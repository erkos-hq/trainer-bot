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
  const student = students.find((registered) => registered.number === number) ?? assert.fail(`no student has the number ${String(number)}`);
  assert.deepEqual(answer, student);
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
