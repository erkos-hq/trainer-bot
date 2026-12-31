import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import { Before, Given, Then, When, type DataTable } from '@cucumber/cucumber';
import { createCleaning, toReaderChat, type Cleaned, type Cleaning, type Student, type Trainer } from '../../src/cleaning/clean.ts';
import type { ModelRequest } from '../../src/reader/chat.ts';
import { readChat } from '../../src/reader/read-chat.ts';
import { fakeModel } from '../../tests/fake-model.ts';

const PLACEHOLDER = '[removido]';
/** The start of the two messages that cannot be cleaned and have a text. */
const SICK_MESSAGE = 'a Ana Souza Dias está com dengue';

/** The fields of the error for a text that may not be registered. The class is not imported, see the design. */
type Refusal = Error & { student?: unknown; what?: unknown; place?: unknown; reason?: unknown };

/** One row of the table of chats. */
interface ChatRow {
  students: number[];
  notRegistered: number[];
}

let trainer: Trainer;
let bot: string;
let students: Student[];
let chats: Map<string, ChatRow>;
let cleaning: Cleaning | undefined;
let cleaningBefore: Cleaning | undefined;
let leftOut: number | undefined;
let result: Cleaned | undefined;
let creationError: unknown;
let answer: Student | 'trainer' | null | undefined;
let weekday: string;
let time: string;
let written: string;
let writtenAt: string;
let requests: ModelRequest[];

Before(() => {
  trainer = { name: '', nicknames: [] };
  bot = '';
  students = [];
  chats = new Map();
  cleaning = undefined;
  cleaningBefore = undefined;
  leftOut = undefined;
  result = undefined;
  creationError = undefined;
  answer = undefined;
  weekday = '';
  time = '';
  written = '';
  writtenAt = '';
  requests = [];
});

/** A cell of a row. A missing column is an empty cell. */
function cell(row: Record<string, string>, column: string): string {
  return new Map(Object.entries(row)).get(column) ?? '';
}

/** A list with commas in one cell. An empty cell is an empty list. */
function listOf(text: string): string[] {
  return text
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part !== '');
}

function toStudent(row: Record<string, string>): Student {
  return { number: Number(cell(row, 'number')), name: cell(row, 'name'), nicknames: listOf(cell(row, 'nicknames')) };
}

/** The cleaning of one chat. Somebody under "not registered" is left out. */
function openChat(name: string): { opened: Cleaning; here: number[] } {
  const chat = chats.get(name) ?? assert.fail(`no chat has the name: ${name}`);
  const registered = students.filter((student) => !chat.notRegistered.includes(student.number));
  cleaning = createCleaning(trainer, registered, bot);
  return { opened: cleaning, here: chat.students };
}

function cleanIn(chatName: string, text: string): void {
  const { opened, here } = openChat(chatName);
  result = opened.clean(text, here);
}

function theResult(): Cleaned {
  return result ?? assert.fail('no message was cleaned');
}

function cleanedResult(): Extract<Cleaned, { cleaned: true }> {
  const current = theResult();
  if (!current.cleaned) assert.fail(`the message was not cleaned: ${current.reason}`);
  return current;
}

/** Where the [removido] with this number starts in the version for Claude. The first one has the number 1. */
function placeOf(number: number, text: string): number {
  let at = -1;
  for (let count = 0; count < number; count += 1) {
    at = text.indexOf(PLACEHOLDER, at + 1);
    if (at === -1) assert.fail(`there is no ${PLACEHOLDER} number ${String(number)} in: ${text}`);
  }
  return at;
}

function assertOnlyHiddenPerson(number: number, possible: string[]): void {
  const { text, hiddenPeople } = cleanedResult();
  assert.deepEqual(hiddenPeople, [{ at: placeOf(number, text), possible }]);
}

/** A row of letters, with accents. */
function lettersOf(text: string): string[] {
  return text.split(/[^\p{L}]+/u).filter((word) => word !== '');
}

function studentWithNumber(number: number): Student {
  return students.find((registered) => registered.number === number) ?? assert.fail(`no student has the number ${String(number)}`);
}

/** Puts new objects in place of the old ones, because a cleaning from before has the old ones. */
function setNicknames(student: Student, nicknames: string[]): void {
  students = students.map((registered) => (registered === student ? { ...student, nicknames } : registered));
}

function addNickname(number: number, nickname: string): void {
  const student = studentWithNumber(number);
  setNicknames(student, [...student.nicknames, nickname]);
}

function theError(): Refusal {
  if (!(creationError instanceof Error)) assert.fail('there is no error, the cleaning was not refused');
  return creationError;
}

/** Takes out the nickname that the error points at. Any other error is thrown again. */
function leaveOutRefused(error: unknown): void {
  if (!(error instanceof Error) || error.name !== 'RefusedError') throw error;
  const { student: number, place } = error as Refusal;
  if (typeof number !== 'number') assert.fail(`the error has no student: ${error.message}`);
  if (typeof place !== 'number') assert.fail(`the error has no place: ${error.message}`);
  const student = studentWithNumber(number);
  if (place < 0 || place >= student.nicknames.length) assert.fail(`there is no nickname at the place ${String(place)}: ${error.message}`);
  setNicknames(
    student,
    student.nicknames.filter((_, index) => index !== place),
  );
}

Given('the trainer {string}, the bot {string} and these students are registered:', (name: string, username: string, table: DataTable) => {
  trainer = { name, nicknames: [] };
  bot = username;
  students = table.hashes().map(toStudent);
});
Given('these chats exist:', (table: DataTable) => {
  chats = new Map(
    table.hashes().map((row) => [
      cell(row, 'chat'),
      {
        students: listOf(cell(row, 'students')).map(Number),
        notRegistered: listOf(cell(row, 'not registered')).map(Number),
      },
    ]),
  );
});
Given('only these students are registered:', (table: DataTable) => {
  students = table.hashes().map(toStudent);
});
Given('Ana has a class on {string} at {string} in the weekly plan', (classDay: string, classTime: string) => {
  weekday = classDay;
  time = classTime;
});
Given('Ana wrote {string} at {string}', (text: string, at: string) => {
  written = text;
  writtenAt = at;
});
Given('a cleaning was created with the registered students', () => {
  cleaningBefore = createCleaning(trainer, students, bot);
});
Given('student {int} also has the nickname {string}', (number: number, nickname: string) => {
  addNickname(number, nickname);
});

When('{string} is cleaned in the chat {string}', (text: string, chatName: string) => {
  cleanIn(chatName, text);
});
When('{string} is cleaned in a chat with the unknown student {int}', (text: string, number: number) => {
  result = createCleaning(trainer, students, bot).clean(text, [number]);
});
When('a message without a text is cleaned in the chat {string}', (chatName: string) => {
  // TypeScript refuses this. The test is for a caller that gets it wrong while the program runs.
  cleanIn(chatName, undefined as unknown as string);
});
When('a message of {int} characters is cleaned in the chat {string}', (length: number, chatName: string) => {
  cleanIn(chatName, SICK_MESSAGE.padEnd(length));
});
When('a message that causes an error is cleaned in the chat {string}', (chatName: string) => {
  // The cleaning is created first, so that only the message meets the error.
  const { opened, here } = openChat(chatName);
  const normalize = Object.getOwnPropertyDescriptor(String.prototype, 'normalize') ?? assert.fail('there is no normalize');
  Object.defineProperty(String.prototype, 'normalize', {
    ...normalize,
    value: () => {
      throw new Error(`cannot normalize: ${SICK_MESSAGE}`);
    },
  });
  try {
    result = opened.clean(SICK_MESSAGE, here);
  } finally {
    Object.defineProperty(String.prototype, 'normalize', normalize);
  }
});
When('Claude answers about {string}', (codeName: string) => {
  answer = createCleaning(trainer, students, bot).whoIs(codeName);
});
When('a second student gets the number {int}', (number: number) => {
  try {
    createCleaning(trainer, [...students, { number, name: 'Outra Pessoa', nicknames: [] }], bot);
  } catch (error) {
    creationError = error;
  }
});
When('student {int} also gets the nickname {string}', (number: number, nickname: string) => {
  addNickname(number, nickname);
  try {
    createCleaning(trainer, students, bot);
  } catch (error) {
    creationError = error;
  }
});
When('every refused nickname is left out', () => {
  // One try more than there are nicknames, so that it cannot go on for ever.
  const tries = students.reduce((count, student) => count + student.nicknames.length, 1);
  let count = 0;
  while (count < tries) {
    try {
      cleaning = createCleaning(trainer, students, bot);
      leftOut = count;
      return;
    } catch (error) {
      leaveOutRefused(error);
      count += 1;
    }
  }
  assert.fail(`the cleaning was still refused after ${String(tries)} tries`);
});
When('{string} is cleaned without the list of the students of the chat', (text: string) => {
  // TypeScript refuses this. The test is for a caller that gets it wrong while the program runs.
  result = createCleaning(trainer, students, bot).clean(text, undefined as unknown as number[]);
});
When('the message is cleaned, and the chat is made for the reader and read', async () => {
  cleanIn('Ana', written);
  const chat = toReaderChat({
    kind: 'group',
    now: writtenAt,
    students: [7],
    plan: [{ students: [7], weekday, time }],
    earlierMessages: [],
    newMessages: [{ id: 'm1', at: writtenAt, from: 7, text: cleanedResult().text, photo: false }],
  });
  const fake = fakeModel({ stopReason: 'end_turn', text: '{}' });
  requests = fake.requests;
  await readChat(chat, fake.model);
  assert.equal(requests.length, 1);
});

Then('Claude gets {string}', (text: string) => {
  assert.equal(cleanedResult().text, text);
});
Then('the bot saves {string}', (text: string) => {
  const forClaude = cleanedResult().text;
  const current = cleaning ?? assert.fail('no cleaning was created');
  assert.equal(current.toSave(forClaude), text);
});
Then('[removido] number {int} can be {string}, and no other person is hidden', (number: number, possible: string) => {
  assertOnlyHiddenPerson(number, possible.split(', '));
});
Then('[removido] number {int} is nobody of this chat, and no other person is hidden', (number: number) => {
  assertOnlyHiddenPerson(number, []);
});
Then('the answer is about student {int}', (number: number) => {
  assert.deepEqual(answer, studentWithNumber(number));
});
Then('the answer is about the trainer', () => {
  assert.equal(answer, 'trainer');
});
Then('the answer is about nobody', () => {
  assert.equal(answer, null);
});
Then('the message is not cleaned, because {string}', (reason: string) => {
  const current = theResult();
  if (current.cleaned) assert.fail(`the message was cleaned: ${current.text.slice(0, 80)}`);
  assert.equal(current.reason, reason);
});
Then('the result has nothing of the message', () => {
  const printed = inspect(theResult(), { depth: null });
  for (const part of ['Ana', 'Souza', 'dengue']) {
    assert.ok(!printed.includes(part), `the result has "${part}"`);
  }
});
Then('the cleaning is not created, because {string}', (message: string) => {
  if (!(creationError instanceof Error)) assert.fail('the cleaning was created');
  assert.equal(creationError.message, message);
});
Then('the request to Claude has {string}', (text: string) => {
  const sent = JSON.parse(requests[0]?.chat ?? '') as { newMessages: { text: string }[] };
  assert.deepEqual(
    sent.newMessages.map((message) => message.text),
    [text],
  );
});
Then('the request to Claude has no registered name', () => {
  const [request] = requests;
  if (request === undefined) assert.fail('no request was sent to Claude');
  // A nickname that starts with @ is a username, so this list has the usernames too.
  const names = [trainer, ...students].flatMap(({ name, nicknames }) => [name, ...nicknames]);
  const parts = new Set(names.flatMap(lettersOf).filter((part) => part.length > 2));
  assert.ok(parts.size > 0, 'there is no name to look for');
  const sent = lettersOf(`${request.instructions}\n${request.chat}`);
  assert.deepEqual(
    sent.filter((word) => parts.has(word)),
    [],
  );
});
Then('it is refused as a {string} of student {int} at place {int}, because of {string}', (what: string, number: number, place: number, reason: string) => {
  const error = theError();
  assert.deepEqual(
    { name: error.name, what: error.what, student: error.student, place: error.place, reason: error.reason },
    { name: 'RefusedError', what, student: number, place, reason },
  );
});
Then('the error has nothing of the names and nicknames', () => {
  const printed = inspect(theError(), { showHidden: true, depth: null }).toLowerCase();
  const people = [trainer, ...students];
  const parts = people.flatMap(({ name }) => lettersOf(name.toLowerCase())).filter((part) => part.length > 2);
  assert.ok(parts.length > 0, 'there is no name to look for');
  const words = new Set(lettersOf(printed));
  assert.deepEqual(
    parts.filter((part) => words.has(part)),
    [],
    'the error has a part of a name',
  );
  // A nickname and a username count only as a whole: "bot" is a reason, and also a part of "@treino_bot".
  const nicknames = people.flatMap((person) => person.nicknames).map((nickname) => nickname.trim().toLowerCase());
  assert.deepEqual(
    nicknames.filter((nickname) => nickname.length > 2 && printed.includes(nickname)),
    [],
    'the error has a nickname or a username',
  );
});
Then('the cleaning from before still turns {string} into {string} in the chat of student {int}', (text: string, expected: string, number: number) => {
  const before = cleaningBefore ?? assert.fail('no cleaning was created before');
  const current = before.clean(text, [number]);
  if (!current.cleaned) assert.fail(`the message was not cleaned: ${current.reason}`);
  assert.equal(current.text, expected);
});
Then('{int} nicknames were left out', (number: number) => {
  assert.equal(leftOut ?? assert.fail('no refused nickname was looked for'), number);
});
Then('{string} is cleaned to {string} for the students {int} and {int}', (text: string, expected: string, first: number, second: number) => {
  const current = cleaning ?? assert.fail('no cleaning was created');
  const cleaned = current.clean(text, [first, second]);
  if (!cleaned.cleaned) assert.fail(`the message was not cleaned: ${cleaned.reason}`);
  assert.equal(cleaned.text, expected);
});
