import assert from 'node:assert/strict';
import { Before, Given, Then, When, type DataTable } from '@cucumber/cucumber';
import { ModelUnavailable, type Chat, type Message, type Model, type ModelRequest, type PrivatePart, type Reading } from '../../src/reader/chat.ts';
import { createClaude, MODELS } from '../../src/reader/claude.ts';
import { INSTRUCTIONS } from '../../src/reader/instructions.ts';
import { readChat } from '../../src/reader/read-chat.ts';
import { errorAnswer, fakeFetch } from '../../tests/fake-fetch.ts';
import { fakeModel } from '../../tests/fake-model.ts';

const TRAINER = 'Léo';
const API_KEY = 'test-key';

/** What Claude is like in the scenarios in which it cannot be used. */
interface BrokenClaude {
  key: string | undefined;
  answer: () => Response;
}

let kind: Chat['kind'];
let students: string[];
let weekday: string;
let time: string;
let messages: Message[];
let events: Record<string, unknown>[];
let hide: PrivatePart[];
let stopReason: string;
let brokenClaude: BrokenClaude | undefined;
let requests: ModelRequest[];
let reading: Reading | undefined;
let stopped: unknown;

Before(() => {
  kind = 'group';
  students = [];
  weekday = '';
  time = '';
  messages = [];
  events = [];
  hide = [];
  stopReason = 'end_turn';
  brokenClaude = undefined;
  requests = [];
  reading = undefined;
  stopped = undefined;
});

function startChat(chatKind: Chat['kind'], names: string[], classDay: string, classTime: string): void {
  kind = chatKind;
  students = names;
  weekday = classDay;
  time = classTime;
}

function write(from: string, text: string, at: string): void {
  messages = [...messages, { id: `m${String(messages.length + 1)}`, at, from, text }];
}

/** One row of a table as an event. A missing column and an empty cell are null. */
function toEvent(row: Record<string, string>): Record<string, unknown> {
  const cells = new Map(Object.entries(row));
  const cell = (name: string): string | null => {
    const value = cells.get(name);
    return value === undefined || value === '' ? null : value;
  };
  const amount = cell('amount');
  return {
    result: cell('result'),
    person: cell('person'),
    classAt: cell('classAt'),
    cancelledBy: cell('cancelledBy'),
    amount: amount === null ? null : Number(amount),
    month: cell('month'),
    proof: cell('proof'),
    ask: cell('ask'),
  };
}

function usableReading(): Extract<Reading, { usable: true }> {
  if (reading?.usable !== true) assert.fail(`the reading is not usable: ${JSON.stringify(reading)}`);
  return reading;
}

/** The new messages in the one request that the model got. */
function sentNewMessages(): Message[] {
  assert.equal(requests.length, 1);
  const sent = JSON.parse(requests[0]?.chat ?? '') as { newMessages: Message[] };
  return sent.newMessages;
}

Given(
  'a group chat with {string}, who has a class on {string} at {string}',
  (student: string, classDay: string, classTime: string) => {
    startChat('group', [student], classDay, classTime);
  },
);
Given(
  'a group chat with {string} and {string}, who have a class on {string} at {string}',
  (first: string, second: string, classDay: string, classTime: string) => {
    startChat('group', [first, second], classDay, classTime);
  },
);
Given(
  'a private chat about {string}, who has a class on {string} at {string}',
  (student: string, classDay: string, classTime: string) => {
    startChat('private', [student], classDay, classTime);
  },
);
Given('{string} writes {string} at {string}', (from: string, text: string, at: string) => {
  write(from, text, at);
});
Given('{string} writes this text at {string}:', (from: string, at: string, text: string) => {
  write(from, text, at);
});
Given('the model answers:', (table: DataTable) => {
  events = table.hashes().map(toEvent);
});
Given('the model stops early with {string}', (reason: string) => {
  // A complete and valid answer, so that only the stop reason can be why it is refused.
  stopReason = reason;
  events = [toEvent({ result: 'cancelled', person: 'Ana', classAt: '2026-12-22T18:00', cancelledBy: 'student', proof: 'm1' })];
});
Given('the model marks {string} in {string} as private', (text: string, message: string) => {
  hide = [...hide, { text, message }];
});
Given('there is no API key', () => {
  brokenClaude = { key: undefined, answer: () => errorAnswer(401, 'invalid key') };
});
Given('Claude refuses the API key', () => {
  brokenClaude = { key: API_KEY, answer: () => errorAnswer(401, 'invalid key') };
});
Given('the monthly limit is reached', () => {
  brokenClaude = { key: API_KEY, answer: () => errorAnswer(429, 'limit reached', 'enforced_spend_limit_reached') };
});

When('the chat is read at {string}', async (now: string) => {
  const chat: Chat = {
    kind,
    now,
    trainer: TRAINER,
    students,
    plan: [{ students, weekday, time }],
    earlierMessages: [],
    newMessages: messages,
  };
  if (brokenClaude === undefined) {
    const fake = fakeModel({ stopReason, text: JSON.stringify({ events, hide }) });
    requests = fake.requests;
    reading = await readChat(chat, fake.model);
    return;
  }
  try {
    const model: Model = createClaude(brokenClaude.key, MODELS.haiku, fakeFetch(brokenClaude.answer).fetch);
    reading = await readChat(chat, model);
  } catch (error) {
    stopped = error;
  }
});

Then('the reading has exactly these events:', (table: DataTable) => {
  assert.deepEqual(usableReading().events, table.hashes().map(toEvent));
});
Then('the reading hides nothing', () => {
  assert.deepEqual(usableReading().hide, []);
});
Then('the reading hides {string} in {string}', (text: string, message: string) => {
  assert.deepEqual(usableReading().hide, [{ text, message }]);
});
Then('the reading is unusable, and the reason contains {string}', (text: string) => {
  if (reading?.usable !== false) assert.fail(`the reading is not unusable: ${JSON.stringify(reading)}`);
  assert.ok(reading.reason.includes(text), `the reason is: ${reading.reason}`);
  assert.ok(!('events' in reading));
});
Then('the reader stops with the message {string}', (message: string) => {
  assert.ok(stopped instanceof ModelUnavailable);
  assert.equal(stopped.message, message);
  assert.equal(reading, undefined);
});
Then('the API key is not in the message', () => {
  assert.ok(stopped instanceof Error);
  assert.ok(!stopped.message.includes(API_KEY));
});
Then('the model gets exactly {int} new message', (count: number) => {
  assert.equal(sentNewMessages().length, count);
});
Then('it is from {string} and has this text:', (from: string, text: string) => {
  const [first] = sentNewMessages();
  assert.equal(first?.from, from);
  assert.equal(first.text, text);
});
Then('the model gets the same instructions as always', () => {
  assert.equal(requests.length, 1);
  assert.equal(requests[0]?.instructions, INSTRUCTIONS);
});
