import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import { After, Before, Given, Then, When } from '@cucumber/cucumber';
import { runBot } from '../../src/bot/bot.ts';
import { readBotKey, readTrainer } from '../../src/bot/settings.ts';
import { BotStop } from '../../src/bot/telegram.ts';
import { accepted, BOT_KEY, fakeWorld, message, refused, theBot, type Call, type FakeWorld, type Step } from '../../tests/fake-telegram.ts';

const ACCOUNTS = new Map([['Léo', 7], ['Paula', 8]]);
const KEY_REFUSED = 'Telegram refused the bot key. Copy the current one from @BotFather into .env and start again.';

let givenKey: string;
let givenTrainer: string;
let startsAt: string | undefined;
/** The row of responses has three parts: the failed first tries, the response to getMe, and the rest in the order of the Given steps. */
let failedFirstTries: Step[];
let nameResponse: Response;
let rest: (Step | (() => Step))[];
let failedAnswers: number;
let lastNumber: number;
let world: FakeWorld | undefined;
let plannedCalls: number;
let stopped: unknown;
let stopSeen: boolean;

Before({ tags: '@card-2' }, () => {
  givenKey = '';
  givenTrainer = '';
  startsAt = undefined;
  failedFirstTries = [];
  nameResponse = theBot();
  rest = [];
  failedAnswers = 0;
  // Not 0, so that a bot that counts the messages in place of reading their numbers is noticed.
  lastNumber = 40;
  world = undefined;
  plannedCalls = 0;
  stopped = undefined;
  stopSeen = false;
});

After({ tags: '@card-2' }, () => {
  if (stopSeen) return;
  // The normal end: the bot has used every planned response, and the fake refuses the next fetch with 401.
  expectStop(KEY_REFUSED);
  const { calls } = theWorld();
  assert.equal(calls.length, plannedCalls + 1, `the calls are: ${inspect(calls)}`);
  assert.equal(calls.at(-1)?.method, 'getUpdates');
});

function accountOf(name: string): number {
  return ACCOUNTS.get(name) ?? assert.fail(`no account is known for: ${name}`);
}

function nextNumber(): number {
  lastNumber += 1;
  return lastNumber;
}

/** A private message with any content, in the form that `message` gives. */
function privateMessage(id: number, from: string, content: Record<string, unknown>): Record<string, unknown> {
  const account = accountOf(from);
  return { message_id: id, from: { id: account }, chat: { id: account, type: 'private' }, ...content };
}

/** One fetch brings this list. The time passes while the bot waits for it. */
function addList(updates: Record<string, unknown>[], minutesLater = 0): void {
  rest.push(() => {
    theWorld().pass(minutesLater * 60);
    return accepted(updates);
  });
}

/** One fetch brings private messages of one person. Only the trainer gets an answer, so only then a response to it is planned. */
function writeInPrivate(from: string, updates: Record<string, unknown>[], minutesLater = 0): void {
  addList(updates, minutesLater);
  if (String(accountOf(from)) === givenTrainer) rest.push(accepted({}));
}

function noConnection(times: number): Step[] {
  return Array.from({ length: times }, () => null);
}

function theWorld(): FakeWorld {
  return world ?? assert.fail('the bot did not run');
}

function callsOf(method: string): Call[] {
  return theWorld().calls.filter((call) => call.method === method);
}

function expectStop(text: string): void {
  assert.ok(stopped instanceof BotStop, `the bot ended with: ${inspect(stopped)}`);
  assert.equal(stopped.message, text);
}

/** Counts every answer that the bot sent, also one for which the scenario planned no response. */
function expectAnswers(name: string, times: number): Call[] {
  const answers = callsOf('sendMessage');
  assert.equal(answers.length - failedAnswers, times, `the answers are: ${inspect(answers)}`);
  for (const { content } of answers) assert.equal(content.chat_id, accountOf(name));
  return answers;
}

Given('the bot is set up for {string}', (name: string) => {
  givenKey = BOT_KEY;
  givenTrainer = String(accountOf(name));
});
Given('the bot has the setting TELEGRAM_BOT_TOKEN {string}', (value: string) => {
  givenKey = value;
});
Given('the bot has the setting TRAINER_TELEGRAM_ID {string}', (value: string) => {
  givenTrainer = value;
});
Given('the clock of the bot shows {string}', (localTime: string) => {
  startsAt = localTime;
});
Given('{string} sends the bot a private message with the text {string}', (from: string, text: string) => {
  writeInPrivate(from, [message(nextNumber(), accountOf(from), text)]);
});
Given('{string} sends the bot a private message with a photo', (from: string) => {
  writeInPrivate(from, [message(nextNumber(), accountOf(from), null)]);
});
Given('{string} sends the bot a private message with a voice message', (from: string) => {
  const id = nextNumber();
  writeInPrivate(from, [{ update_id: id, message: privateMessage(id, from, { voice: { file_id: 'x' } }) }]);
});
Given('{string} sends the bot a private message with a sticker', (from: string) => {
  const id = nextNumber();
  writeInPrivate(from, [{ update_id: id, message: privateMessage(id, from, { sticker: { file_id: 'x' } }) }]);
});
Given(
  '{string} sends the bot a private message with the text {string}, but the answer does not get through {int} times',
  (from: string, text: string, times: number) => {
    addList([message(nextNumber(), accountOf(from), text)]);
    rest.push(...noConnection(times), accepted({}));
    failedAnswers += times;
  },
);
Given(
  '{string} sends the bot a private message with the text {string}, but Telegram refuses the answer with {int} and the text {string}',
  (from: string, text: string, status: number, reason: string) => {
    addList([message(nextNumber(), accountOf(from), text)]);
    rest.push(refused(status, reason));
    failedAnswers += 1;
  },
);
Given(
  '{int} minutes later, {string} sends the bot a private message with the text {string}',
  (minutes: number, from: string, text: string) => {
    writeInPrivate(from, [message(nextNumber(), accountOf(from), text)], minutes);
  },
);
Given('{int} minutes later, nobody writes', (minutes: number) => {
  addList([], minutes);
});
Given('{int} private messages from {string} waited while the bot was off', (count: number, from: string) => {
  writeInPrivate(from, Array.from({ length: count }, () => message(nextNumber(), accountOf(from), 'oi')));
});
Given('{string} edits the message', (from: string) => {
  const edited = privateMessage(lastNumber, from, { text: 'a Ana pagou 600' });
  addList([{ update_id: nextNumber(), edited_message: edited }]);
});
Given('{string} writes {string} in a group with the bot', (from: string, text: string) => {
  addList([message(nextNumber(), accountOf(from), text, 'group')]);
});
Given('Telegram refuses the bot key at the start', () => {
  nameResponse = refused(401, 'Unauthorized');
});
Given('Telegram refuses the next fetch with {int} and the text {string}', (status: number, reason: string) => {
  rest.push(refused(status, reason));
});
Given('the first {int} tries to reach Telegram fail', (times: number) => {
  failedFirstTries = noConnection(times);
});
Given('the next {int} tries to reach Telegram fail', (times: number) => {
  rest.push(...noConnection(times));
});

When('the bot runs', async () => {
  const row = [...failedFirstTries, nameResponse, ...rest];
  plannedCalls = row.length;
  const started = fakeWorld(row);
  world = started;
  const { telegram, clock, print, pass } = started;
  // The clock of the fake begins at 0.
  if (startsAt !== undefined) pass(new Date(startsAt).getTime() / 1000);
  try {
    const botKey = readBotKey(givenKey);
    const trainer = readTrainer(givenTrainer, botKey);
    await runBot({ telegram, trainer, clock, print });
  } catch (error) {
    stopped = error;
  }
});

Then('{string} gets this answer, {int} time:', (name: string, times: number, text: string) => {
  for (const { content } of expectAnswers(name, times)) assert.equal(content.text, text);
});
Then('{string} gets an answer {int} time', (name: string, times: number) => {
  expectAnswers(name, times);
});
Then('nobody gets an answer', () => {
  assert.deepEqual(callsOf('sendMessage'), []);
});
Then('the terminal shows exactly:', (text: string) => {
  assert.deepEqual(theWorld().lines, text.split('\n'));
});
Then('the bot asks Telegram only for new messages', () => {
  const fetches = callsOf('getUpdates');
  assert.notEqual(fetches.length, 0);
  for (const { content } of fetches) assert.deepEqual(content.allowed_updates, ['message']);
});
Then('the bot stops with the message {string}', (text: string) => {
  stopSeen = true;
  expectStop(text);
  // The fake refuses every further call with 401, so the message alone does not show that the bot stopped in time.
  const { calls } = theWorld();
  assert.ok(calls.length <= plannedCalls, `the bot went on, the calls are: ${inspect(calls)}`);
});
Then('Telegram was not called', () => {
  assert.deepEqual(theWorld().calls, []);
});
Then('the secret part of the bot key is nowhere in the terminal', () => {
  assert.ok(stopped instanceof Error, `the bot ended with: ${inspect(stopped)}`);
  const shown = [...theWorld().lines, stopped.message].join('\n');
  // Without a colon, this is the whole key.
  const givenPart = givenKey.slice(givenKey.indexOf(':') + 1);
  for (const part of ['fake-key', givenPart]) {
    // Every text contains the empty text.
    if (part !== '') assert.ok(!shown.includes(part), `"${part}" is in: ${shown}`);
  }
});
Then('the bot waited {int}, {int} and {int} seconds before it tried again', (first: number, second: number, third: number) => {
  assert.deepEqual(theWorld().waits, [first, second, third]);
});
Then('the bot confirmed the message only after the answer', () => {
  const { calls } = theWorld();
  const lastAnswer = calls.findLastIndex(({ method }) => method === 'sendMessage');
  assert.notEqual(lastAnswer, -1, 'the bot sent no answer');
  const isFetch = ({ method }: Call): boolean => method === 'getUpdates';
  // Only the fetch that brought the message. Any other one before the answer could confirm it.
  assert.equal(calls.slice(0, lastAnswer).filter(isFetch).length, 1, `the calls are: ${inspect(calls)}`);
  assert.equal(calls.slice(lastAnswer).find(isFetch)?.content.offset, lastNumber + 1);
});
