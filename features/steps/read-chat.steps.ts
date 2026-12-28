import assert from 'node:assert/strict';
import { After, Before, Given, Then, When, type DataTable } from '@cucumber/cucumber';
import { ModelUnavailable, type Chat, type Message, type Model, type ModelRequest, type PrivatePart, type Reading } from '../../src/reader/chat.ts';
import { createClaude, MODELS } from '../../src/reader/claude.ts';
import { INSTRUCTIONS } from '../../src/reader/instructions.ts';
import { readChat } from '../../src/reader/read-chat.ts';
import { errorAnswer, fakeFetch, goodAnswer, type SentRequest } from '../../tests/fake-fetch.ts';
import { fakeModel } from '../../tests/fake-model.ts';

const TRAINER = 'Léo';
const API_KEY = 'test-key';

/** The key and the answer of Claude, in the scenarios that run Anthropic's package with a fake `fetch`. */
interface ClaudeSetup {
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
let price: number | undefined;
let claude: ClaudeSetup | undefined;
let sentRequests: SentRequest[];
let startedTraces: string[];
let stopTraces: (() => void) | undefined;
let errorSeen: boolean;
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
  price = undefined;
  claude = undefined;
  sentRequests = [];
  startedTraces = [];
  stopTraces = undefined;
  errorSeen = false;
  requests = [];
  reading = undefined;
  stopped = undefined;
});

After(() => {
  // The traces first, because the check below can throw.
  stopTraces?.();
  // An error that no step looked at fails the scenario.
  if (!errorSeen) assert.ifError(stopped);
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

/** The key and the answer can come from two steps. The answer is made when the request arrives, after all Given steps. */
function setUpClaude(change: Partial<ClaudeSetup>): void {
  claude = { key: API_KEY, answer: () => goodAnswer(JSON.stringify({ events, hide })), ...claude, ...change };
}

function connect(setup: ClaudeSetup): Model {
  const fake = fakeFetch(setup.answer);
  sentRequests = fake.requests;
  return createClaude(setup.key, MODELS.haiku, fake.fetch);
}

/** The error that stopped the reader. A step that calls this has looked at it. */
function theError(): Error {
  errorSeen = true;
  if (!(stopped instanceof Error)) assert.fail(`the reader did not stop, the reading is: ${JSON.stringify(reading)}`);
  return stopped;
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
  setUpClaude({ key: undefined, answer: () => errorAnswer(401, 'invalid key') });
});
Given('Claude refuses the API key', () => {
  setUpClaude({ answer: () => errorAnswer(401, 'invalid key') });
});
Given('the monthly limit is reached', () => {
  setUpClaude({ answer: () => errorAnswer(429, 'limit reached', 'enforced_spend_limit_reached') });
});
Given('the API key has a space before it and a line break after it', () => {
  setUpClaude({ key: ` ${API_KEY}\n` });
});
Given('the API key has {} inside', (what: string) => {
  const characters = new Map([
    ['a line break', '\n'],
    ['a space', ' '],
    ['an invisible character', '\u200b'],
    ['the letter é', 'é'],
  ]);
  const character = characters.get(what) ?? assert.fail(`no character is known for: ${what}`);
  setUpClaude({ key: `${API_KEY}${character}30` });
});
Given('the API key has only spaces and line breaks', () => {
  setUpClaude({ key: ' \n \n' });
});
Given('Claude refuses the request with a text that repeats the key', () => {
  setUpClaude({ answer: () => errorAnswer(400, `the key ${API_KEY} is not valid`) });
});
Given('the program collects traces, and the environment asks for chats in them', async () => {
  // With the fake model, Anthropic's package would never run, and no trace could start.
  setUpClaude({});
  // Loaded here, so that only this scenario fails if the package does not bring it any more.
  const { trace } = await import('@opentelemetry/api');
  stopTraces = () => {
    trace.disable();
    delete process.env.ANTHROPIC_OPEN_TELEMETRY_TRACES_CONTENT_MODE;
  };
  process.env.ANTHROPIC_OPEN_TELEMETRY_TRACES_CONTENT_MODE = 'content';
  const startSpan = (name: string) => {
    startedTraces.push(name);
    return trace.wrapSpanContext({ traceId: '1'.repeat(32), spanId: '1'.repeat(16), traceFlags: 1 });
  };
  const startActiveSpan = (name: string): never => {
    startedTraces.push(name);
    throw new Error('the scenarios do not expect an active span');
  };
  assert.ok(trace.setGlobalTracerProvider({ getTracer: () => ({ startSpan, startActiveSpan }) }));
});
Given('the weekly plan also has the price {int}', (amount: number) => {
  price = amount;
});
Given('the model cancels the class of {string}, with the character U+202E in the name', (name: string) => {
  events = [toEvent({ result: 'cancelled', person: `${name}\u202e`, classAt: '2026-12-22T18:00', cancelledBy: 'student', proof: 'm1' })];
});

When('the reader is created', () => {
  if (claude === undefined) assert.fail('no step has set an API key');
  try {
    connect(claude);
  } catch (error) {
    stopped = error;
  }
});
When('the chat is read at {string}', async (now: string) => {
  const planned = { students, weekday, time, ...(price !== undefined && { price }) };
  const chat: Chat = {
    kind,
    now,
    trainer: TRAINER,
    students,
    plan: [planned],
    earlierMessages: [],
    newMessages: messages,
  };
  try {
    let model: Model;
    if (claude === undefined) {
      const fake = fakeModel({ stopReason, text: JSON.stringify({ events, hide }) });
      requests = fake.requests;
      model = fake.model;
    } else {
      model = connect(claude);
    }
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
  const error = theError();
  assert.ok(error instanceof ModelUnavailable);
  assert.equal(error.message, message);
  assert.equal(reading, undefined);
});
Then('the API key is not in the message', () => {
  assert.ok(!theError().message.includes(API_KEY));
});
Then('the reader stops with an error about two people with the name {string}', (name: string) => {
  const error = theError();
  assert.ok(!(error instanceof ModelUnavailable));
  assert.ok(error.message.includes(`two people have the same name: "${name}"`), `the message is: ${error.message}`);
  assert.equal(reading, undefined);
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
Then('the key was sent without the space and the line break', () => {
  assert.equal(sentRequests.length, 1);
  assert.equal(sentRequests[0]?.headers.get('authorization'), `Bearer ${API_KEY}`);
});
Then('nothing was sent to Claude', () => {
  assert.equal(sentRequests.length, 0);
});
Then('no trace was started', () => {
  // One request shows that Anthropic's package ran.
  assert.equal(sentRequests.length, 1);
  assert.deepEqual(startedTraces, []);
});
Then('the model gets a weekly plan with only the students, the weekday and the time', () => {
  assert.equal(requests.length, 1);
  const sent = JSON.parse(requests[0]?.chat ?? '') as { plan: unknown };
  assert.deepEqual(sent.plan, [{ students, weekday, time }]);
});
Then('the reason does not have the character U+202E', () => {
  if (reading?.usable !== false) assert.fail(`the reading is not unusable: ${JSON.stringify(reading)}`);
  assert.ok(!reading.reason.includes('\u202e'));
});
Then('the model is not asked', () => {
  assert.equal(requests.length, 0);
  assert.equal(sentRequests.length, 0);
});
