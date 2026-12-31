// The entrance of the cleaning: it takes the private parts out of a message before Claude gets it. See design 0026.
import type { Chat, Message, PlannedClass } from '../reader/chat.ts';
import { findAddresses, findCnpjWithLetters, findPixCodes, findRandomKeys } from './addresses.ts';
import { findHealthDetails } from './health-details.ts';
import { codeName, createPeople, findNames, findUsernames, nameToSave, TRAINER, type Person, type Student, type Trainer } from './names.ts';
import { findKnownNumbers, findLongNumbers, findSingleDigits } from './numbers.ts';
import { findNameWords, findWords, fold, makeUniform, mergeMarks, replaceMarks, type HiddenPerson, type Mark, type Span, type Word } from './text.ts';

export { RefusedError } from './names.ts';
export type { Student, Trainer } from './names.ts';
export type { HiddenPerson } from './text.ts';

declare const forClaude: unique symbol;
declare const forSaving: unique symbol;

/** A text that Claude may read. */
export type ForClaude = string & { readonly [forClaude]: true };
/** A text that the bot may save. */
export type ForSaving = string & { readonly [forSaving]: true };
/** Any other text. */
export type Original<T extends string> = T extends ForClaude | ForSaving ? never : T;

export type Cleaned =
  | { cleaned: true; text: ForClaude; hiddenPeople: HiddenPerson[] }
  | { cleaned: false; reason: string };

export interface Cleaning {
  /** `here` has the numbers of the students of this chat. In the private chat of the trainer, these are all. */
  clean: <T extends string>(original: Original<T>, here: readonly number[]) => Cleaned;
  toSave: (text: ForClaude) => ForSaving;
  whoIs: (codeName: string) => Student | 'trainer' | null;
}

/** A chat before the code names are put in. It has no field for a real name. */
export interface CleanedChat extends Pick<Chat, 'kind' | 'now'> {
  students: readonly number[];
  plan: readonly (Pick<PlannedClass, 'weekday' | 'time'> & { students: readonly number[] })[];
  earlierMessages: readonly CleanedMessage[];
  newMessages: readonly CleanedMessage[];
}
export interface CleanedMessage extends Pick<Message, 'id' | 'at'> {
  from: number | 'trainer' | 'bot';
  /** With a photo, this is the text under it, and it can be empty. */
  text: ForClaude;
  photo: boolean;
}

const NOT_REGISTERED = 'a student of the chat is not registered';
const STOPPED = 'the cleaning stopped with an error';

/** The longest message in Telegram has 4,096 characters. The limit keeps a very long text from blocking the bot. */
const MOST_CHARACTERS = 10_000;

/** A username in Telegram, without the @. With anything else, no mention of the bot would be found. */
const BOT_USERNAME = /^[A-Za-z]\w*$/;

const REMOVED = '[removido]';
/** The word `Treinador`, so that nobody can type the code name of the trainer. */
const ORDINARY_TRAINER = 'treinador';

// The places in the list under "How the rules work together". `TYPED_RANK` is for everything that somebody types like the bot.
const PIX_CODE_RANK = 1;
const ADDRESS_RANK = 2;
const KNOWN_NUMBER_RANK = 3;
const TYPED_RANK = 4;

// For a text in the form of `fold`.
const TYPED_CODE_NAME = /(?<!\p{L})alun[oa][-_]?\p{Nd}+/gu;
const TYPED_PLACEHOLDER = /\[(?:saude|numero|removido|foto)\]/g;

// For the version for Claude.
const WHOLE_CODE_NAME = /(?<![\p{L}\p{Nd}])(?:Aluno\d+|Treinador)(?![\p{L}\p{Nd}])/gu;
const OTHER_PLACEHOLDER = /\[(?:SAUDE|NUMERO)\]/g;

/**
 * One cleaning is enough for all chats. A mistake in the list of people is an error here, and not when a message arrives.
 * It is a `RefusedError` if a name, a nickname or a username may not be registered. `bot` is the username of the bot in
 * Telegram, without the @.
 */
export function createCleaning(trainer: Trainer, registered: readonly Student[], bot: string): Cleaning {
  if (!BOT_USERNAME.test(bot)) throw new Error('the username of the bot is not allowed');
  const people = createPeople(trainer, registered, bot);
  const numbers = new Set(registered.map(({ number }) => number));
  const byCodeName = new Map(people.map((person) => [person.code, person]));
  const savedNames = new Map(people.map((person) => [person.code, nameToSave(person, people, person.student?.name ?? trainer.name)]));

  return {
    clean: (original, here) => {
      try {
        // This stands in the `try` too, because a caller can forget the list.
        if (!here.every((number) => numbers.has(number))) return { cleaned: false, reason: NOT_REGISTERED };
        // A new list each time, because all chats use the other one.
        const peopleNow = people.map((person) => ({ ...person, here: person.student === null || here.includes(person.student.number) }));
        return cleanText(original, peopleNow, bot);
      } catch {
        // The error is dropped, because it can contain the message.
        return { cleaned: false, reason: STOPPED };
      }
    },
    toSave: (text) =>
      text
        .replace(OTHER_PLACEHOLDER, REMOVED)
        .replace(WHOLE_CODE_NAME, (code) => savedNames.get(code) ?? code) as ForSaving,
    whoIs: (code) => {
      const person = byCodeName.get(code);
      return person === undefined ? null : person.student ?? 'trainer';
    },
  };
}

function cleanText(original: string, people: readonly Person[], bot: string): Cleaned {
  checkLength(original);
  const uniform = makeUniform(original);
  // Again, because one character can become 18.
  checkLength(uniform);
  const { text, hiddenPeople } = replaceMarks(uniform, mergeMarks(findMarks(uniform, people, bot)));
  return { cleaned: true, text: text as ForClaude, hiddenPeople };
}

function checkLength(text: string): void {
  if (text.length > MOST_CHARACTERS) throw new Error('the text is too long');
}

/** What every rule wants to replace. No rule sees the result of another one. */
function findMarks(text: string, people: readonly Person[], bot: string): Mark[] {
  const words = findWords(text);
  // For the search for names, which looks at both.
  const nameWords = findNameWords(text);
  const folded = fold(text);
  return [
    ...hide(findPixCodes(text), PIX_CODE_RANK),
    // Before the usernames, so that a name in a link gives no hidden person.
    ...hide([...findAddresses(text), ...findRandomKeys(text)], ADDRESS_RANK),
    ...findUsernames(people, [nameWords, words], text, bot),
    ...hide([...findCnpjWithLetters(text), ...findKnownNumbers(text), ...findSingleDigits(text)], KNOWN_NUMBER_RANK),
    ...findTyped(folded, TYPED_CODE_NAME).map((mark) => ({ ...mark, possible: [] })),
    ...findTyped(folded, TYPED_PLACEHOLDER),
    ...findOrdinaryTrainer(words),
    // Twice, because the apostrophe is a part of the name in `D'Angelo`, but not in `d'Ana`. If both find a name with the
    // same number of words, the first one counts.
    ...findNames(people, nameWords, text),
    ...findNames(people, words, text),
    ...findLongNumbers(text),
    ...findHealthDetails(words),
  ];
}

function hide(spans: readonly Span[], rank: number): Mark[] {
  return spans.map((span) => ({ ...span, rank, to: REMOVED }));
}

function findTyped(folded: string, pattern: RegExp): Mark[] {
  return Array.from(folded.matchAll(pattern), ({ 0: typed, index: start }) => (
    { start, end: start + typed.length, rank: TYPED_RANK, to: REMOVED }
  ));
}

function findOrdinaryTrainer(words: readonly Word[]): Mark[] {
  return words
    .filter(({ folded }) => folded === ORDINARY_TRAINER)
    .map(({ start, end }) => ({ start, end, rank: TYPED_RANK, to: ORDINARY_TRAINER }));
}

/** The chat for the reader, with code names in every field. */
export function toReaderChat({ kind, now, students, plan, earlierMessages, newMessages }: CleanedChat): Chat {
  return {
    kind,
    now,
    trainer: TRAINER,
    students: students.map(codeName),
    plan: plan.map((planned) => ({ students: planned.students.map(codeName), weekday: planned.weekday, time: planned.time })),
    earlierMessages: earlierMessages.map(toReaderMessage),
    newMessages: newMessages.map(toReaderMessage),
  };
}

function toReaderMessage({ id, at, from, text, photo }: CleanedMessage): Message {
  return { id, at, from: authorOf(from), text: photo ? withPhoto(text) : text };
}

function authorOf(from: CleanedMessage['from']): string {
  if (from === 'bot') return from;
  return from === 'trainer' ? TRAINER : codeName(from);
}

function withPhoto(text: string): string {
  return text === '' ? '[foto]' : `[foto] ${text}`;
}

/**
 * Gives a text its type back that was cleaned before, for example after it was stored. It is also for the bot's own
 * messages, which have code names from the start. It does not clean anything, so it is never for a message that arrives,
 * and never for a saved text, because that has the real names.
 */
export function alreadyCleaned<T extends string>(text: T extends ForSaving ? never : T): ForClaude {
  const cleaned: string = text;
  return cleaned as ForClaude;
}
