import {
  RESULTS,
  type Chat,
  type ChatEvent,
  type Message,
  type Model,
  type ModelReply,
  type PlannedClass,
  type PrivatePart,
  type Reading,
  type Result,
} from './chat.ts';
import { INSTRUCTIONS } from './instructions.ts';

type FormRules = Readonly<Record<string, (value: unknown) => boolean>>;

const BOT = 'bot';

/** In the order of `getUTCDay`. */
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The JSON schema that the model has to follow. */
export const ANSWER_FORMAT: Record<string, unknown> = {
  type: 'object',
  properties: {
    events: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        properties: {
          result: { type: 'string', enum: RESULTS },
          person: { type: ['string', 'null'] },
          classAt: { type: ['string', 'null'] },
          cancelledBy: { anyOf: [{ type: 'string', enum: ['trainer', 'student'] }, { type: 'null' }] },
          amount: { type: ['number', 'null'] },
          month: { type: ['string', 'null'] },
          proof: { type: ['string', 'null'] },
          ask: { type: ['string', 'null'] },
        },
        required: ['result', 'person', 'classAt', 'cancelledBy', 'amount', 'month', 'proof', 'ask'],
        additionalProperties: false,
      },
    },
    hide: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          message: { type: 'string' },
        },
        required: ['text', 'message'],
        additionalProperties: false,
      },
    },
  },
  required: ['events', 'hide'],
  additionalProperties: false,
};

// The same format again, as code. The model can answer in another form, although it was told not to.
const ANSWER_RULES: FormRules = {
  events: (value) => Array.isArray(value) && value.length > 0,
  hide: (value) => Array.isArray(value),
};
const EVENT_RULES: FormRules = {
  result: (value) => RESULTS.some((result) => result === value),
  person: isTextOrNull,
  classAt: isTextOrNull,
  cancelledBy: (value) => value === null || value === 'trainer' || value === 'student',
  amount: (value) => value === null || typeof value === 'number',
  month: isTextOrNull,
  proof: isTextOrNull,
  ask: isTextOrNull,
};
const PRIVATE_PART_RULES: FormRules = { text: isText, message: isText };

/** A character above U+FFFF has two UTF-16 units, and each gets its own code. `split` takes them apart. */
function codeOf(character: string): string {
  return character
    .split('')
    .map((unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, '0')}`)
    .join('');
}

/**
 * Make a value safe to print: as JSON, not longer than 80 characters, and with the code in place of control characters,
 * invisible characters for formatting, and the line and paragraph separators.
 */
export function quote(value: unknown): string {
  const json = value === undefined ? 'undefined' : JSON.stringify(value);
  return json.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, codeOf).slice(0, 80);
}

/** The chat as JSON for the model, with weekdays and a calendar, so that it does not have to count days. */
export function describeChat(chat: Chat): string {
  const describe = ({ id, at, from, text }: Message): Message => ({ id, at: withWeekday(at), from, text });
  return JSON.stringify({
    kind: chat.kind,
    now: withWeekday(chat.now),
    trainer: chat.trainer,
    students: chat.students,
    calendar: calendarAround(chat.now),
    plan: chat.plan.map(({ students, weekday, time }) => ({ students, weekday, time })),
    earlierMessages: chat.earlierMessages.map(describe),
    newMessages: chat.newMessages.map(describe),
  });
}

/** Refuse every answer that cannot be true for this chat. The first problem makes the whole answer unusable. */
export function checkAnswer(reply: ModelReply, chat: Chat): Reading {
  const answer = parseJson(reply.text);
  const formProblem = findFormProblem(reply, answer);
  if (formProblem !== null) return { usable: false, reason: formProblem };

  const { events, hide } = answer as { events: ChatEvent[]; hide: PrivatePart[] };
  const repaired = repairEvents(events, chat);
  const problem =
    firstProblem(repaired, findEmptyField) ??
    findWrongValue(repaired, hide, chat) ??
    firstProblem(repaired, (event) => findMisfit(event, chat)) ??
    firstProblem(repaired, (event) => findSecondResult(event, repaired));
  return problem === null ? { usable: true, events: repaired, hide } : { usable: false, reason: problem };
}

/** The reading of a chat without a new message from a person. A new object each time, because the caller could change it. */
function nothingNew(): Reading {
  const event: ChatEvent = { result: 'nothing', person: null, classAt: null, cancelledBy: null, amount: null, month: null, proof: null, ask: null };
  return { usable: true, events: [event], hide: [] };
}

/** Read one chat. A chat with a mistake is refused before the model is asked. It is not asked if no person wrote something new. */
export async function readChat(chat: Chat, model: Model): Promise<Reading> {
  const problem = findChatProblem(chat);
  if (problem !== null) throw new Error(`The chat cannot be read: ${problem}`);
  if (chat.newMessages.every(({ from }) => from === BOT)) return nothingNew();

  const reply = await model({ instructions: INSTRUCTIONS, chat: describeChat(chat), format: ANSWER_FORMAT });
  return checkAnswer(reply, chat);
}

// Dates. They are texts without a time zone, so only the UTC functions of `Date` give the right day.

function startOfDay(text: string): Date {
  return new Date(`${text.slice(0, 10)}T00:00:00Z`);
}

function weekdayOf(text: string): string {
  return String(WEEKDAYS.at(startOfDay(text).getUTCDay()));
}

function withWeekday(text: string): string {
  return `${text} (${weekdayOf(text)})`;
}

/** From 7 days before to 14 days after. */
function calendarAround(now: string): string[] {
  return Array.from({ length: 22 }, (_, index) => {
    const day = startOfDay(now);
    day.setUTCDate(day.getUTCDate() - 7 + index);
    return withWeekday(day.toISOString().slice(0, 10));
  });
}

/** `Date` turns 30 February into 2 March and 24:00 into the next day. Then the text does not come back. */
function isRealTime(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) return false;
  const date = new Date(`${text}:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

// Problems. Each function returns a sentence for the reason, or null if everything is fine.

function firstProblem<T>(items: readonly T[], find: (item: T) => string | null): string | null {
  for (const item of items) {
    const problem = find(item);
    if (problem !== null) return problem;
  }
  return null;
}

function firstWrong<T>(problem: string, values: readonly T[], isValid: (value: T, index: number) => boolean): string | null {
  const wrong = values.findIndex((value, index) => !isValid(value, index));
  return wrong === -1 ? null : `${problem}: ${quote(values.at(wrong))}`;
}

/** The checks on the answer compare names, ids and times. So these have to be right before the model is asked. */
function findChatProblem({ now, trainer, students, plan, earlierMessages, newMessages }: Chat): string | null {
  const messages = [...earlierMessages, ...newMessages];
  const ids = messages.map(({ id }) => id);
  const names = [trainer, ...students];
  const lowerCaseNames = names.map((name) => name.toLowerCase());
  return (
    firstWrong('nobody can have the name of the bot', names, (name) => name.toLowerCase() !== BOT) ??
    firstWrong('two people have the same name', names, (name, index) => lowerCaseNames.indexOf(name.toLowerCase()) === index) ??
    firstWrong('an author is not in the chat', messages.map(({ from }) => from), (from) => from === BOT || names.includes(from)) ??
    firstWrong('somebody in the plan is not a student', plan.flatMap((planned) => planned.students), (person) => students.includes(person)) ??
    firstWrong('two messages have the same id', ids, (id, index) => ids.indexOf(id) === index) ??
    firstWrong('a date and time is not real', [now, ...messages.map(({ at }) => at)], isRealTime) ??
    firstWrong('a weekday in the plan is not valid', plan.map(({ weekday }) => weekday), (weekday) => WEEKDAYS.includes(weekday)) ??
    firstWrong('a time in the plan is not valid', plan.map(({ time }) => time), (time) => isRealTime(`2000-01-01T${time}`))
  );
}

// Points 1 and 2 of design 0001: the form of the answer.

function isText(value: unknown): boolean {
  return typeof value === 'string';
}

function isTextOrNull(value: unknown): boolean {
  return value === null || isText(value);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Text that is not JSON becomes undefined, which no JSON text can give. */
function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function findFormProblem({ stopReason, text }: ModelReply, answer: unknown): string | null {
  if (stopReason !== 'end_turn') return `the model stopped for another reason than end_turn: ${quote(stopReason)}`;
  if (!isObject(answer)) return `the answer is not a JSON object: ${quote(text)}`;
  return (
    findFieldProblem(answer, ANSWER_RULES) ??
    findEntryProblem('events', answer.events as unknown[], EVENT_RULES) ??
    findEntryProblem('hide', answer.hide as unknown[], PRIVATE_PART_RULES)
  );
}

function findEntryProblem(list: string, entries: readonly unknown[], rules: FormRules): string | null {
  return firstProblem(entries, (entry) =>
    isObject(entry) ? findFieldProblem(entry, rules) : `an entry of ${list} is not an object: ${quote(entry)}`,
  );
}

function findFieldProblem(content: Record<string, unknown>, rules: FormRules): string | null {
  const fields = new Map(Object.entries(content));
  return (
    firstWrong('a field is not known', [...fields.keys()], (name) => Object.hasOwn(rules, name)) ??
    firstProblem(Object.entries(rules), ([name, isValid]) =>
      fields.has(name) ? firstWrong(`${name} has a wrong value`, [fields.get(name)], isValid) : `${name} is missing`,
    )
  );
}

// The repairs.

/** The fields that a result uses. An optional one can be empty. */
function fieldsOf(result: Result): { needed: readonly string[]; optional: readonly string[] } {
  switch (result) {
    case 'cancelled':
      return { needed: ['person', 'classAt', 'cancelledBy', 'proof'], optional: [] };
    case 'payment':
      return { needed: ['person', 'proof'], optional: ['amount', 'month'] };
    case 'not_clear':
      return { needed: ['proof'], optional: ['person', 'classAt', 'ask'] };
    case 'nothing':
      return { needed: [], optional: [] };
    default:
      return { needed: ['person', 'classAt', 'proof'], optional: [] };
  }
}

function repairEvents(events: readonly ChatEvent[], chat: Chat): ChatEvent[] {
  const others = events.filter(({ result }) => result !== 'nothing');
  return (others.length > 0 ? others : events.slice(0, 1))
    .map(emptyUnusedFields)
    .map((event) => (event.result === 'not_clear' ? emptyWrongFields(event, chat) : event));
}

function emptyUnusedFields(event: ChatEvent): ChatEvent {
  const { needed, optional } = fieldsOf(event.result);
  const keep = <T>(field: string, value: T): T | null => (needed.includes(field) || optional.includes(field) ? value : null);
  return {
    result: event.result,
    person: keep('person', event.person),
    classAt: keep('classAt', event.classAt),
    cancelledBy: keep('cancelledBy', event.cancelledBy),
    amount: keep('amount', event.amount),
    month: keep('month', event.month),
    proof: keep('proof', event.proof),
    ask: keep('ask', event.ask),
  };
}

/** For `not_clear`, the bot asks a person. So a wrong detail is left out, and the rest can still be used. */
function emptyWrongFields(event: ChatEvent, { trainer, students }: Chat): ChatEvent {
  const keep = (value: string | null, isValid: (value: string) => boolean): string | null =>
    value !== null && isValid(value) ? value : null;
  return {
    ...event,
    person: keep(event.person, (person) => students.includes(person)),
    classAt: keep(event.classAt, isRealTime),
    ask: keep(event.ask, (ask) => ask === trainer || students.includes(ask)),
  };
}

// Points 3 and 4: the values.

function findEmptyField(event: ChatEvent): string | null {
  const { needed } = fieldsOf(event.result);
  const empty = Object.entries(event).find(([field, value]) => value === null && needed.includes(field));
  return empty === undefined ? null : `${event.result} needs the field ${empty[0]}`;
}

function isAmount(amount: number): boolean {
  return Number.isFinite(amount) && amount > 0 && Math.round(amount * 100) / 100 === amount;
}

/** `?? []` leaves out the empty fields. After point 3, only the optional ones can be empty. */
function findWrongValue(events: readonly ChatEvent[], hide: readonly PrivatePart[], chat: Chat): string | null {
  const messages = [...chat.earlierMessages, ...chat.newMessages];
  const isProof = (proof: string): boolean => chat.newMessages.some(({ id, from }) => id === proof && from !== BOT);
  return (
    firstWrong('person is not a student', events.flatMap(({ person }) => person ?? []), (person) => chat.students.includes(person)) ??
    firstWrong('proof is not a new message from a person', events.flatMap(({ proof }) => proof ?? []), isProof) ??
    firstWrong('classAt is not a real date and time', events.flatMap(({ classAt }) => classAt ?? []), isRealTime) ??
    firstWrong('month is not a real month', events.flatMap(({ month }) => month ?? []), (month) => isRealTime(`${month}-01T00:00`)) ??
    firstWrong('amount is not valid', events.flatMap(({ amount }) => amount ?? []), isAmount) ??
    firstWrong('message of a private part is not in the chat', hide.map(({ message }) => message), (message) => messages.some(({ id }) => id === message))
  );
}

// Point 5: the answer and the chat.

function misfit(results: string, { person, classAt }: ChatEvent, problem: string): string {
  return `${results} for ${quote(person)} at ${quote(classAt)}: ${problem}`;
}

function findMisfit(event: ChatEvent, chat: Chat): string | null {
  const { result, classAt } = event;
  const proof = chat.newMessages.find(({ id }) => id === event.proof);
  if (result === 'not_clear' || classAt === null || proof === undefined) return null;

  const problem = findProofMisfit(event, classAt, proof, chat) ?? findPlanMisfit(event, classAt, chat.plan);
  return problem === null ? null : misfit(result, event, problem);
}

/** Times are compared as text. A message of the same minute was written after the start. */
function findProofMisfit({ result, cancelledBy }: ChatEvent, classAt: string, proof: Message, chat: Chat): string | null {
  const started = proof.at >= classAt;
  const byTrainer = proof.from === chat.trainer;
  if (cancelledBy === 'trainer') return byTrainer ? null : 'not written by the trainer';
  if (cancelledBy === 'student') return byTrainer || !started ? null : 'after the class started';
  if (result === 'moved') return hasTrainerMessage(chat) ? null : 'no message from the trainer';
  return started ? null : 'before the class started';
}

function hasTrainerMessage({ trainer, earlierMessages, newMessages }: Chat): boolean {
  return [...earlierMessages, ...newMessages].some(({ from }) => from === trainer);
}

/** An extra class can be given, but not in place of a planned class of the same day. */
function findPlanMisfit({ result, person }: ChatEvent, classAt: string, plan: readonly PlannedClass[]): string | null {
  const times = plan
    .filter(({ students, weekday }) => weekday === weekdayOf(classAt) && students.some((student) => student === person))
    .map(({ time }) => time);
  if (times.includes(classAt.slice(11))) return null;
  if (result !== 'given') return 'not in the weekly plan';
  return times.length === 0 ? null : 'planned at another time';
}

function findSecondResult(event: ChatEvent, events: readonly ChatEvent[]): string | null {
  const { result, person, classAt } = event;
  if (person === null || classAt === null) return null;
  const second = events.find((other) => other !== event && other.person === person && other.classAt === classAt);
  return second === undefined ? null : misfit(`${result} and ${second.result}`, event, 'two results');
}
