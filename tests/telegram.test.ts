// The three calls to Telegram, with a fake network. No test in this file calls Telegram.
import { inspect } from 'node:util';
import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { BotStop, createTelegram, Refused, TryAgain, type Clock, type Telegram } from '../src/bot/telegram.ts';
import { fakeFetch } from './fake-fetch.ts';
import { accepted, BOT_KEY, fakeWorld, message, refused, theBot } from './fake-telegram.ts';

// Code that forgets the given fetch cannot reach Telegram either. Nothing in this file takes this one away.
vi.stubGlobal('fetch', () => Promise.reject(new TypeError('This test has no network.')));

const SECRET = 'fake-key'; // The part of the key after the colon.
const ADDRESS = `https://api.telegram.org/bot${BOT_KEY}`;

const KEY_REFUSED = 'Telegram refused the bot key. Copy the current one from @BotFather into .env and start again.'; // S3
const ANOTHER_COPY = 'Another copy of the bot has taken over, so this one stops. If you did not start another one, somebody may have the bot key. README.md says what to do.'; // S6
const WEBHOOK = 'A webhook is set for this bot, so Telegram does not give the messages to this program. If you did not set it, somebody may have the bot key. README.md says what to do.'; // S7

interface Method {
  method: string;
  call: (telegram: Telegram) => Promise<unknown>;
  content: Record<string, unknown>;
  seconds: number;
  good: () => Response;
}
const getMe: Method = { method: 'getMe', call: (telegram) => telegram.getName(), content: {}, seconds: 15, good: theBot };
const getUpdates: Method = {
  method: 'getUpdates',
  call: (telegram) => telegram.getUpdates(null),
  content: { timeout: 50, allowed_updates: ['message'] },
  seconds: 60,
  good: () => accepted([]),
};
const sendMessage: Method = {
  method: 'sendMessage',
  call: (telegram) => telegram.send(7, 'Não anoto nada.'),
  content: { chat_id: 7, text: 'Não anoto nada.' },
  seconds: 15,
  good: () => accepted({}),
};
const allMethods = [getMe, getUpdates, sendMessage];

/** Gives the error of a call. So every failed call is also a test for the key: nothing that Node prints for the error may have it (R3). */
async function failureOf(call: Promise<unknown>): Promise<unknown> {
  const error = await call.then(
    () => { throw new Error('This call has to fail, but it worked.'); },
    (reason: unknown) => reason,
  );
  expect(inspect(error, { depth: null, showHidden: true })).not.toContain(SECRET);
  return error;
}

function expectTryAgain(error: unknown, reason: string, seconds: number | null = null): void {
  expect(error).toBeInstanceOf(TryAgain);
  expect(error).toMatchObject({ name: 'TryAgain', message: reason, seconds });
}

function expectBotStop(error: unknown, text: string): void {
  expect(error).toBeInstanceOf(BotStop);
  expect(error).toMatchObject({ name: 'BotStop', message: text });
}

function expectRefused(error: unknown, text: string): void {
  expect(error).toBeInstanceOf(Refused);
  expect(error).toMatchObject({ name: 'Refused', message: text });
}

describe.each(allMethods)('the call $method', ({ method, call, content, seconds, good }) => {
  it('is one POST with JSON that follows no redirect', async () => {
    const world = fakeWorld([good()]);

    await call(world.telegram);

    expect(world.calls).toEqual([{ method, content }]);
    const sent = world.requests.map(({ url, method: verb, redirect, headers }) => ({ url, verb, redirect, type: headers.get('content-type') }));
    expect(sent).toEqual([{ url: `${ADDRESS}/${method}`, verb: 'POST', redirect: 'error', type: 'application/json' }]);
  });

  it(`gets a new time limit of ${String(seconds)} seconds each time (R9)`, async () => {
    const world = fakeWorld([good(), good()]);

    await call(world.telegram);
    await call(world.telegram);

    expect(world.limits).toEqual([seconds, seconds]);
  });
});

describe('the name of the bot', () => {
  it('is the @username without the @', async () => {
    expect(await fakeWorld([theBot()]).telegram.getName()).toBe('treino_bot');
  });

  it.each([
    { what: 'one letter', username: 'a' },
    { what: '32 letters', username: 'a'.repeat(32) },
  ])('can have $what', async ({ username }) => {
    expect(await fakeWorld([accepted({ username })]).telegram.getName()).toBe(username);
  });
});

describe('the first number of a fetch', () => {
  // null is in the table above: that call has exactly two fields.
  it.each([0, 43])('is sent as offset if it is %i', async (first) => {
    const world = fakeWorld([accepted([])]);

    await world.telegram.getUpdates(first);

    expect(world.calls).toEqual([{ method: 'getUpdates', content: { offset: first, timeout: 50, allowed_updates: ['message'] } }]);
  });
});

describe('the messages of a fetch', () => {
  // toEqual notices every field too many, for example the text (R6).
  it('come back in their order, with the author and nothing of the content', async () => {
    const { telegram } = fakeWorld([accepted([message(1, 7, 'oi'), message(2, 8, null), message(3, 7, 'segredo')])]);

    expect(await telegram.getUpdates(null)).toEqual([
      { id: 1, message: { from: 7, isPrivate: true } },
      { id: 2, message: { from: 8, isPrivate: true } },
      { id: 3, message: { from: 7, isPrivate: true } },
    ]);
  });

  it('can be none', async () => {
    expect(await fakeWorld([accepted([])]).telegram.getUpdates(null)).toEqual([]);
  });

  it.each(['group', 'supergroup', 'channel'])('are not private if they are from a %s', async (type) => {
    const { telegram } = fakeWorld([accepted([message(1, 7, 'oi', type)])]);

    expect(await telegram.getUpdates(null)).toEqual([{ id: 1, message: { from: 7, isPrivate: false } }]);
  });

  it('are not private if the chat has no type', async () => {
    const { telegram } = fakeWorld([accepted([{ update_id: 1, message: { from: { id: 7 }, chat: {} } }])]);

    expect(await telegram.getUpdates(null)).toEqual([{ id: 1, message: { from: 7, isPrivate: false } }]);
  });

  const from = { id: 7 };
  const chat = { id: 7, type: 'private' };

  it.each([
    { what: 'an update without a message', update: {} },
    { what: 'an update with an edited message', update: { edited_message: { from, chat, text: 'oi' } } },
    { what: 'an update with null as its message', update: { message: null } },
    { what: 'a message without an author', update: { message: { chat, text: 'oi' } } },
    { what: 'a message with null as its author', update: { message: { from: null, chat, text: 'oi' } } },
    { what: 'a message with an author without a number', update: { message: { from: {}, chat, text: 'oi' } } },
    { what: 'a message with a text as the number of its author', update: { message: { from: { id: '7' }, chat, text: 'oi' } } },
    { what: 'a message without a chat', update: { message: { from, text: 'oi' } } },
    { what: 'a message with null as its chat', update: { message: { from, chat: null, text: 'oi' } } },
  ])('are null for $what, and the next one is still there', async ({ update }) => {
    const { telegram } = fakeWorld([accepted([{ update_id: 1, ...update }, message(2, 7, 'oi')])]);

    expect(await telegram.getUpdates(null)).toEqual([
      { id: 1, message: null },
      { id: 2, message: { from: 7, isPrivate: true } },
    ]);
  });
});

describe('an answer to the trainer', () => {
  // Otherwise the bot could send the same answer again and again.
  it.each([
    { what: 'an empty content', response: () => accepted({}) },
    { what: 'null as its content', response: () => accepted(null) },
    { what: 'no content', response: () => accepted(undefined) },
  ])('is sent if Telegram responds with ok and $what', async ({ response }) => {
    const world = fakeWorld([response()]);

    await world.telegram.send(7, 'oi');

    expect(world.calls).toEqual([{ method: 'sendMessage', content: { chat_id: 7, text: 'oi' } }]);
  });
});

describe('an unreadable response', () => {
  const page = '<!doctype html><title>Proxy</title>';

  // An example is the proxy of a company. None of these may stop the bot as if the key was wrong (R10).
  const notFromTelegram = [
    { what: 'an HTML page with 401', response: () => new Response(page, { status: 401, headers: { 'content-type': 'text/html' } }) },
    { what: 'an HTML page with 200', response: () => new Response(page, { status: 200, headers: { 'content-type': 'text/html' } }) },
    { what: 'an empty text with 502', response: () => new Response('', { status: 502 }) },
    { what: 'JSON that is cut off', response: () => new Response('{"ok":true,') },
    { what: 'other JSON with 401', response: () => Response.json({ error: 'login' }, { status: 401 }) },
    { what: 'JSON with an error_code but without ok, with 401', response: () => Response.json({ error_code: 401 }, { status: 401 }) },
    { what: 'JSON with null as ok, with 401', response: () => Response.json({ ok: null, error_code: 401 }, { status: 401 }) },
    { what: 'JSON with a text as ok', response: () => Response.json({ ok: 'true', result: [] }) },
    { what: 'ok false without an error_code, with 401', response: () => Response.json({ ok: false }, { status: 401 }) },
    { what: 'ok false with a text as error_code, with 401', response: () => Response.json({ ok: false, error_code: '401' }, { status: 401 }) },
    { what: 'the JSON value null', response: () => Response.json(null) },
    { what: 'a JSON list', response: () => Response.json([]) },
    { what: 'a JSON text', response: () => Response.json('ok') },
  ];

  describe.each(allMethods)('to $method', ({ call }) => {
    it.each(notFromTelegram)('is $what', async ({ response }) => {
      const { telegram } = fakeWorld([response()]);

      expectTryAgain(await failureOf(call(telegram)), 'unreadable response');
    });
  });

  it.each([
    { what: 'no content', result: undefined },
    { what: 'null as its content', result: null },
    { what: 'a bot without a name', result: { id: 123, is_bot: true } },
    { what: 'a bot with a number as its name', result: { username: 123 } },
    // The name is shown in the terminal. So only what Telegram allows in a @username gets through (R19).
    { what: 'a bot with an empty name', result: { username: '' } },
    { what: 'a bot with a name of 33 letters', result: { username: 'a'.repeat(33) } },
    { what: 'a bot with a line break at the end of its name', result: { username: 'treino_bot\n' } },
    { what: 'a bot with a space in its name', result: { username: 'treino bot' } },
    { what: 'a bot with a hyphen in its name', result: { username: 'treino-bot' } },
    { what: 'a bot with an @ before its name', result: { username: '@treino_bot' } },
    { what: 'a bot with an invisible character in its name', result: { username: 'treino\u202E_bot' } },
  ])('to getMe is also ok with $what', async ({ result }) => {
    const { telegram } = fakeWorld([accepted(result)]);

    expectTryAgain(await failureOf(telegram.getName()), 'unreadable response');
  });

  // The bot could never confirm an entry without a number, and would fetch it again and again without a pause (R8).
  const { message: content } = message(1, 7, 'oi');

  it.each([
    { what: 'no content', result: undefined },
    { what: 'null as its content', result: null },
    { what: 'an object in place of the list', result: {} },
    { what: 'an entry without a message number', result: [{ message: content }] },
    { what: 'an entry without a message number after a good one', result: [message(1, 7, 'oi'), { message: content }] },
    { what: 'an entry without a message number before a good one', result: [{ message: content }, message(1, 7, 'oi')] },
    { what: 'an entry with a text as its message number', result: [{ update_id: '1', message: content }] },
    { what: 'an entry with a broken number as its message number', result: [{ update_id: 1.5, message: content }] },
    { what: 'null as an entry', result: [null] },
  ])('to getUpdates is also ok with $what', async ({ result }) => {
    const { telegram } = fakeWorld([accepted(result)]);

    expectTryAgain(await failureOf(telegram.getUpdates(null)), 'unreadable response');
  });
});

describe('a status from Telegram', () => {
  describe.each(allMethods)('for $method', ({ call }) => {
    it.each([429, 500, 502])('is temporary if it is %i', async (status) => {
      const world = fakeWorld([refused(status, 'Something is wrong')]);

      expectTryAgain(await failureOf(call(world.telegram)), `status ${String(status)}`);
      expect(world.calls).toHaveLength(1); // To try again is not the work of this file.
    });

    it.each([
      { what: '401', status: 401, text: 'Unauthorized', message: KEY_REFUSED },
      { what: '404', status: 404, text: 'Not Found', message: KEY_REFUSED },
      { what: '409 because of another copy', status: 409, text: 'Conflict: terminated by other getUpdates request', message: ANOTHER_COPY },
      { what: '409 without a text', status: 409, text: undefined, message: ANOTHER_COPY },
      { what: '409 while a webhook is active', status: 409, text: "Conflict: can't use getUpdates method while webhook is active", message: WEBHOOK },
      { what: '409 because of a new webhook', status: 409, text: 'Conflict: terminated by setWebhook request', message: WEBHOOK },
      { what: '409 with the word in capital letters', status: 409, text: 'CONFLICT: WEBHOOK', message: WEBHOOK },
    ])('stops the bot if it is $what (R13)', async ({ status, text, message: expected }) => {
      const { telegram } = fakeWorld([refused(status, text)]);

      expectBotStop(await failureOf(call(telegram)), expected);
    });
  });

  const oddStatuses = [400, 403, 421, 499];

  describe.each([getMe, getUpdates])('for $method', ({ call }) => {
    it.each(oddStatuses)('is temporary if it is %i', async (status) => {
      const { telegram } = fakeWorld([refused(status, 'Bad Request')]);

      expectTryAgain(await failureOf(call(telegram)), `status ${String(status)}`);
    });
  });

  it.each(oddStatuses)('refuses the answer to the trainer if it is %i', async (status) => {
    const { telegram } = fakeWorld([refused(status, 'Bad Request: chat not found')]);

    expectRefused(await failureOf(telegram.send(7, 'oi')), `${String(status)}: Bad Request: chat not found`);
  });

  it.each([
    { what: 'there is none', description: undefined },
    { what: 'it is null', description: null },
    { what: 'it is a number', description: 5 },
  ])('has "no details" in place of a text if $what', async ({ description }) => {
    const { telegram } = fakeWorld([Response.json({ ok: false, error_code: 400, description }, { status: 400 })]);

    expectRefused(await failureOf(telegram.send(7, 'oi')), '400: no details');
  });

  it('is the error_code, and never the HTTP status (R10)', async () => {
    const { telegram } = fakeWorld([
      Response.json({ ok: false, error_code: 401 }, { status: 200 }),
      Response.json({ ok: false, error_code: 500 }, { status: 401 }),
      Response.json({ ok: true, result: [message(1, 7, 'oi')] }, { status: 500 }),
    ]);

    expectBotStop(await failureOf(telegram.getUpdates(null)), KEY_REFUSED);
    expectTryAgain(await failureOf(telegram.getUpdates(null)), 'status 500');
    expect(await telegram.getUpdates(null)).toEqual([{ id: 1, message: { from: 7, isPrivate: true } }]);
  });
});

describe('the wait that Telegram asks for', () => {
  describe.each(allMethods)('after $method', ({ call }) => {
    it.each([
      { what: '90 seconds', parameters: { retry_after: 90 }, seconds: 90 },
      { what: '0 seconds', parameters: { retry_after: 0 }, seconds: 0 },
      { what: 'null if it is a text', parameters: { retry_after: '90' }, seconds: null },
      { what: 'null if it is missing', parameters: {}, seconds: null },
      { what: 'null if the parameters are null', parameters: null, seconds: null },
      { what: 'null if there are no parameters', parameters: undefined, seconds: null },
    ])('is $what', async ({ parameters, seconds }) => {
      const { telegram } = fakeWorld([Response.json({ ok: false, error_code: 429, description: 'Too Many Requests', parameters }, { status: 429 })]);

      expectTryAgain(await failureOf(call(telegram)), 'status 429', seconds);
    });
  });

  it('counts with another status too', async () => {
    const { telegram } = fakeWorld([refused(503, 'Service Unavailable', { retry_after: 5 })]);

    expectTryAgain(await failureOf(telegram.getUpdates(null)), 'status 503', 5);
  });
});

describe('no connection', () => {
  it.each(allMethods)('is the reason if $method does not reach Telegram', async ({ call }) => {
    const world = fakeWorld([null]);

    expectTryAgain(await failureOf(call(world.telegram)), 'no connection, ENOTFOUND');
    expect(world.calls).toHaveLength(1); // To try again is not the work of this file.
  });

  /** Like the errors of Node's fetch: the whole address is in the message, and so is the key. */
  function failedFetch(cause?: unknown): Error {
    return new TypeError(`fetch failed: ${ADDRESS}/getMe`, { cause });
  }

  function causeWith(code: unknown): Error {
    return Object.assign(new Error(`cannot reach ${ADDRESS}/getMe`), { code });
  }

  it.each([
    { what: 'a code with digits and _', error: failedFetch(causeWith('ERR_HTTP2_ERROR')), reason: 'no connection, ERR_HTTP2_ERROR' },
    { what: 'a cause without a code, as after a redirect', error: failedFetch(new Error(`unexpected redirect: ${ADDRESS}/getMe`)), reason: 'no connection' },
    { what: 'no cause', error: failedFetch(), reason: 'no connection' },
    { what: 'null as its cause', error: failedFetch(null), reason: 'no connection' },
    { what: 'the key after the code', error: failedFetch(causeWith(`E ${SECRET}`)), reason: 'no connection' },
    { what: 'the key before the code', error: failedFetch(causeWith(`${SECRET} E`)), reason: 'no connection' },
    { what: 'an empty code', error: failedFetch(causeWith('')), reason: 'no connection' },
    { what: 'a number as its code', error: failedFetch(causeWith(5)), reason: 'no connection' },
    { what: 'a code outside the cause', error: Object.assign(failedFetch(), { code: 'ENOTFOUND' }), reason: 'no connection' },
    { what: 'the name AbortError', error: new DOMException(`aborted: ${ADDRESS}/getMe`, 'AbortError'), reason: 'no connection' },
  ])('is the reason "$reason" for an error with $what', async ({ error, reason }) => {
    const { telegram } = fakeWorld([() => { throw error; }]);

    expectTryAgain(await failureOf(telegram.getName()), reason);
  });
});

describe('the end of the time limit (R9)', () => {
  /** A clock whose limit ends when the test says so, with the same kind of error as AbortSignal.timeout. */
  function clockWithOneLimit(): { clock: Clock; end: () => void } {
    const controller = new AbortController();
    const clock: Clock = {
      now: () => 0,
      wait: () => Promise.reject(new Error('A call to Telegram has no pause of its own.')),
      limit: () => controller.signal,
    };
    return { clock, end: () => { controller.abort(new DOMException('late', 'TimeoutError')); } };
  }

  /** Runs the action when the signal is aborted, or at once if it already is. */
  function onAbort(signal: AbortSignal, action: () => void): void {
    if (signal.aborted) action();
    else signal.addEventListener('abort', action);
  }

  /** Like the real fetch: it ends only when the signal is aborted, and then with the reason of the signal. */
  function noResponse(signal: AbortSignal): Promise<Response> {
    return new Promise<Response>((_resolve, reject) => {
      onAbort(signal, () => { reject(signal.reason as Error); });
    });
  }

  /** A response that starts and never ends. Like the real one, it fails when the signal is aborted. */
  function halfResponse(signal: AbortSignal): Response {
    return new Response(new ReadableStream<Uint8Array>({
      start: (controller) => {
        controller.enqueue(new TextEncoder().encode('{"ok":true,'));
        onAbort(signal, () => { controller.error(signal.reason); });
      },
    }));
  }

  describe.each(allMethods)('ends $method', ({ call }) => {
    it.each([
      { what: 'while nobody responds', answer: noResponse },
      { what: 'while the response is still coming', answer: halfResponse },
    ])('$what', async ({ answer }) => {
      const { clock, end } = clockWithOneLimit();
      const { fetch, requests } = fakeFetch(({ signal }) => answer(signal));

      const failure = failureOf(call(createTelegram({ botKey: BOT_KEY, fetch, clock })));
      await new Promise<void>((resolve) => { setImmediate(resolve); }); // Now the call is waiting.
      expect(requests.map(({ signal }) => signal.aborted)).toEqual([false]);
      end();

      expect(requests.map(({ signal }) => signal.aborted)).toEqual([true]);
      expectTryAgain(await failure, 'no response in time');
    });

    it('at once if it is already over', async () => {
      const { clock, end } = clockWithOneLimit();
      const { fetch } = fakeFetch(({ signal }) => noResponse(signal));
      end();

      expectTryAgain(await failureOf(call(createTelegram({ botKey: BOT_KEY, fetch, clock }))), 'no response in time');
    });
  });

  it('is known by the name of the error, and nothing else of it is used (R3)', async () => {
    const { telegram } = fakeWorld([() => { throw new DOMException(`late: ${ADDRESS}/getMe`, 'TimeoutError'); }]);

    expectTryAgain(await failureOf(telegram.getName()), 'no response in time');
  });
});

describe('the key in a text of Telegram (R3)', () => {
  it.each([
    { text: `key ${BOT_KEY}`, shown: 'key 123:[key]' },
    { text: `key ${BOT_KEY} is not valid, use ${SECRET} or ${SECRET}2`, shown: 'key 123:[key] is not valid, use [key] or [key]2' },
  ])('is replaced every time: $shown', async ({ text, shown }) => {
    const { telegram } = fakeWorld([refused(400, text)]);

    expectRefused(await failureOf(telegram.send(7, 'oi')), `400: ${shown}`);
  });

  it('is in no error, whatever Telegram writes around it', async () => {
    const statuses = fc.constantFrom(400, 401, 403, 404, 409, 429, 500);
    await fc.assert(fc.property(statuses, fc.array(fc.string(), { minLength: 2 }), async (status, parts) => {
      const { telegram } = fakeWorld([refused(status, parts.join(BOT_KEY))]);

      const error = await failureOf(telegram.send(7, 'oi')); // This also looks for the key.

      expect([BotStop, Refused, TryAgain].some((type) => error instanceof type)).toBe(true);
    }));
  });
});

describe('a text of Telegram in the terminal (R19)', () => {
  // Otherwise a text could write a line that looks like one of the bot, or hide one.
  it.each([
    { what: 'line breaks and a tab', text: 'a\nb\rc\td', shown: 'a b c d' },
    { what: 'an escape character', text: 'a\u001B[2Kb', shown: 'a [2Kb' },
    { what: 'invisible characters and separators', text: 'a\u202Eb\u200Bc\u2028d\u2029e', shown: 'a b c d e' },
    // Removed instead of replaced, the two parts of the key would come together.
    { what: 'a character inside the key', text: 'fake\u0000-key', shown: 'fake -key' },
    { what: 'two characters in a row', text: 'a\r\nb', shown: 'a  b' },
  ])('has a space for each such character: $what', async ({ text, shown }) => {
    const { telegram } = fakeWorld([refused(400, text)]);

    expectRefused(await failureOf(telegram.send(7, 'oi')), `400: ${shown}`);
  });
});
