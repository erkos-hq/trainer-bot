// The connection to Claude: Anthropic's real package, with a fake fetch in place of the network.
// No test imports the package. src/reader/claude.ts loads it.
import { inspect } from 'node:util';
import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ModelUnavailable, type Model, type ModelRequest } from '../src/reader/chat.ts';
import { createClaude, MODELS } from '../src/reader/claude.ts';
import { errorAnswer, fakeFetch, goodAnswer, type SentRequest } from './fake-fetch.ts';

// A test that forgets the fake fetch cannot reach Claude. Nothing in this file takes this one away.
let globalFetchCalls = 0;
vi.stubGlobal('fetch', () => {
  globalFetchCalls += 1;
  return Promise.reject(new TypeError('fetch failed'));
});

const KEY = 'test-key';
const request: ModelRequest = { instructions: 'read this', chat: '{}', format: { type: 'object' } };

const NO_KEY = 'The API key is missing. Put it in ANTHROPIC_API_KEY.';
const BAD_KEY = 'The API key has a character that does not belong there, such as a space, a line break, an accent or an invisible character. Paste it into ANTHROPIC_API_KEY again. If you no longer have it, create a new key in the Claude Console.';
const NO_NETWORK = 'Claude could not be reached, or something else answered. Check the internet connection.';
const TOO_LONG = 'Claude took too long to answer. Try again later.';
const KEY_REFUSED = 'Claude refused the API key. Check it in the Claude Console.';
const MONTHLY_LIMIT = 'The account has reached its monthly limit. Raise it in the Claude Console, or wait until next month.';
const OVERLOADED = 'Claude is overloaded or gets too many requests. Wait a few minutes and try again.';

/** The message for every status without a row of its own. */
function requestRefused(status: number, text: string, model = 'claude-haiku-5-5'): string {
  return `Claude refused the request (${String(status)}): ${text}. Check the payment, the limits and the model ${model} in the Claude Console. If they are fine, the code has to be fixed.`;
}

/** The good answer with other fields, for example another stop_reason. */
async function changedAnswer(change: Record<string, unknown>): Promise<Response> {
  const body = (await goodAnswer('the answer').json()) as Record<string, unknown>;
  return Response.json({ ...body, ...change });
}

function theOnly(requests: SentRequest[]): SentRequest {
  const [sent, ...others] = requests;
  if (!sent || others.length > 0) throw new Error(`Expected one request, but there are ${String(requests.length)}.`);
  return sent;
}

/** Starts a call and gives its error. The handler is there at once, also while fake timers hold the call back. */
function failureOf(model: Model): Promise<unknown> {
  return model(request).catch((error: unknown) => error);
}

function thrownBy(action: () => unknown): unknown {
  try {
    return action();
  } catch (error) {
    return error;
  }
}

function expectUnavailable(error: unknown, message: string): void {
  expect(error).toBeInstanceOf(ModelUnavailable);
  expect(error).toMatchObject({ name: 'ModelUnavailable', message });
}

/** Runs the action and gives the name of every environment variable that was read while it ran. */
async function variablesReadBy(action: () => Promise<void>): Promise<Set<string>> {
  const names = new Set<string>();
  const real = process.env;
  process.env = new Proxy(real, {
    get: (target, name) => {
      names.add(String(name));
      return Reflect.get(target, name) as unknown;
    },
  });
  try {
    await action();
  } finally {
    process.env = real;
  }
  return names;
}

beforeEach(() => {
  globalFetchCalls = 0;
  vi.stubEnv('ANTHROPIC_CUSTOM_HEADERS', ''); // The package adds these headers to every request.
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// This test comes first. The package can keep the console functions that it saw in an earlier call, and then the spies see nothing.
describe('what a call prints (S5)', () => {
  it('is nothing, even if the environment asks for every detail', async () => {
    vi.stubEnv('ANTHROPIC_LOG', 'debug');
    const printed = (['debug', 'info', 'log', 'warn', 'error'] as const).map((level) => vi.spyOn(console, level).mockImplementation(() => undefined));
    const { fetch, requests } = fakeFetch(() => goodAnswer('the answer'));

    await createClaude(KEY, MODELS.haiku, fetch)(request);

    expect(requests).toHaveLength(1);
    for (const spy of printed) expect(spy).not.toHaveBeenCalled();
  });
});

describe('the request', () => {
  it('is sent once, to Claude, with the given key', async () => {
    const { fetch, requests } = fakeFetch(() => goodAnswer('the answer'));

    await createClaude(KEY, MODELS.haiku, fetch)(request);

    const sent = theOnly(requests);
    expect(sent.url).toBe('https://api.anthropic.com/v1/messages');
    expect(sent.headers.get('authorization')).toBe('Bearer test-key');
    expect(sent.headers.get('x-api-key')).toBeNull();
  });

  // The whole body: a temperature, a thinking or an effort setting would be one field too many.
  it('has the instructions, the chat and the format, and no other setting', async () => {
    const { fetch, requests } = fakeFetch(() => goodAnswer('the answer'));

    await createClaude(KEY, MODELS.haiku, fetch)(request);

    expect(JSON.parse(theOnly(requests).body) as unknown).toEqual({
      model: 'claude-haiku-5-5',
      max_tokens: 8000,
      system: 'read this',
      messages: [{ role: 'user', content: '{}' }],
      output_config: { format: { type: 'json_schema', schema: { type: 'object' } } },
    });
  });

  it('names Sonnet if the caller chooses it', async () => {
    const { fetch, requests } = fakeFetch(() => goodAnswer('the answer'));

    await createClaude(KEY, MODELS.sonnet, fetch)(request);

    const body = JSON.parse(theOnly(requests).body) as { model: string };
    expect(body.model).toBe('claude-sonnet-5-6');
  });

  it('goes to Claude even if the environment names another server (S3)', async () => {
    vi.stubEnv('ANTHROPIC_BASE_URL', 'https://example.test');
    const { fetch, requests } = fakeFetch(() => goodAnswer('the answer'));

    await createClaude(KEY, MODELS.haiku, fetch)(request);

    expect(theOnly(requests).url).toBe('https://api.anthropic.com/v1/messages');
  });

  it('uses the global fetch if the caller gives none', async () => {
    vi.useFakeTimers();

    const failure = failureOf(createClaude(KEY, MODELS.haiku));
    await vi.advanceTimersByTimeAsync(10_000);

    expect(globalFetchCalls).toBe(5);
    expectUnavailable(await failure, NO_NETWORK);
  });
});

describe('the answer', () => {
  it('comes back with its stop reason and its text', async () => {
    const { fetch } = fakeFetch(() => goodAnswer('the answer'));

    expect(await createClaude(KEY, MODELS.haiku, fetch)(request)).toEqual({ stopReason: 'end_turn', text: 'the answer' });
  });

  it('comes back in the same way if it was cut off', async () => {
    const { fetch } = fakeFetch(() => changedAnswer({ stop_reason: 'max_tokens' }));

    expect(await createClaude(KEY, MODELS.haiku, fetch)(request)).toEqual({ stopReason: 'max_tokens', text: 'the answer' });
  });

  const thinking = { type: 'thinking', thinking: '', signature: 'x' };
  const earlier = { type: 'text', text: 'an earlier block' };
  const last = { type: 'text', text: 'the last text' };

  it.each([
    { blocks: 'two text blocks', content: [earlier, last], text: 'the last text' },
    { blocks: 'a thinking block and two text blocks', content: [thinking, earlier, last], text: 'the last text' },
    { blocks: 'a thinking block after the text', content: [earlier, last, thinking], text: 'the last text' },
    { blocks: 'only a thinking block', content: [thinking], text: '' },
    { blocks: 'no block', content: [], text: '' },
  ])('has the text "$text" if there is $blocks', async ({ content, text }) => {
    const { fetch } = fakeFetch(() => changedAnswer({ content }));

    expect(await createClaude(KEY, MODELS.haiku, fetch)(request)).toEqual({ stopReason: 'end_turn', text });
  });
});

describe('an error from Claude', () => {
  it.each([
    { status: 401, message: KEY_REFUSED },
    { status: 403, message: KEY_REFUSED },
    { status: 429, message: OVERLOADED },
    { status: 500, message: OVERLOADED },
    { status: 529, message: OVERLOADED },
    { status: 400, message: requestRefused(400, 'model not found') },
    { status: 402, message: requestRefused(402, 'model not found') },
    { status: 404, message: requestRefused(404, 'model not found') },
  ])('with the status $status says what to do', async ({ status, message }) => {
    const { fetch } = fakeFetch(() => errorAnswer(status, 'model not found'));

    expectUnavailable(await failureOf(createClaude(KEY, MODELS.haiku, fetch)), message);
  });

  it.each([
    { code: 'enforced_spend_limit_reached', message: MONTHLY_LIMIT },
    { code: 'another_code', message: OVERLOADED },
  ])('with the status 429 and the code $code says what to do', async ({ code, message }) => {
    const { fetch } = fakeFetch(() => errorAnswer(429, 'too much', code));

    expectUnavailable(await failureOf(createClaude(KEY, MODELS.haiku, fetch)), message);
  });

  it('names the model that the caller chose', async () => {
    const { fetch } = fakeFetch(() => errorAnswer(404, 'model not found'));

    expectUnavailable(await failureOf(createClaude(KEY, MODELS.sonnet, fetch)), requestRefused(404, 'model not found', 'claude-sonnet-5-6'));
  });

  it('says so if Claude gives no details', async () => {
    const { fetch } = fakeFetch(() => Response.json({}, { status: 400 }));

    expectUnavailable(await failureOf(createClaude(KEY, MODELS.haiku, fetch)), requestRefused(400, 'no details'));
  });
});

describe('no connection to Claude', () => {
  it('is tried 5 times, and then the error says what to do (S8)', async () => {
    vi.useFakeTimers();
    const { fetch, requests } = fakeFetch(() => Promise.reject(new TypeError('fetch failed')));

    const failure = failureOf(createClaude(KEY, MODELS.haiku, fetch));
    await vi.advanceTimersByTimeAsync(10_000); // The package waits about 7 seconds in total.

    expect(requests).toHaveLength(5);
    expectUnavailable(await failure, NO_NETWORK);
  });

  // For example the login page of a Wi-Fi.
  it.each([
    { what: 'JSON that is cut off', body: '{"id":', type: 'application/json' },
    { what: 'an HTML page', body: '<!doctype html><title>Wi-Fi</title>', type: 'text/html' },
    { what: 'JSON without content', body: '{}', type: 'application/json' },
    { what: 'JSON with a content that is not a list', body: '{"content":"oi"}', type: 'application/json' },
  ])('is the error if the answer is $what', async ({ body, type }) => {
    const { fetch } = fakeFetch(() => new Response(body, { status: 200, headers: { 'content-type': type } }));

    expectUnavailable(await failureOf(createClaude(KEY, MODELS.haiku, fetch)), NO_NETWORK);
  });

  it('is given up after 5 tries of 4 minutes if nobody answers', async () => {
    vi.useFakeTimers();
    // Like the real fetch: it ends only when the package gives up, with the reason of the package.
    const { fetch, requests } = fakeFetch(({ signal }) => new Promise<Response>((_resolve, reject) => {
      signal.addEventListener('abort', () => { reject(signal.reason as Error); });
    }));

    const failure = failureOf(createClaude(KEY, MODELS.haiku, fetch));
    await vi.advanceTimersByTimeAsync(239_999);
    expect(requests[0]?.signal.aborted).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(requests[0]?.signal.aborted).toBe(true);
    await vi.advanceTimersByTimeAsync(968_000); // Four more tries, and the waiting time between them.

    expect(requests).toHaveLength(5);
    expectUnavailable(await failure, TOO_LONG);
  });
});

describe('the key', () => {
  it('is replaced in the text of an error, every time (S2)', async () => {
    const { fetch } = fakeFetch(() => errorAnswer(400, 'key test-key is not valid, use test-key2'));

    const error = await failureOf(createClaude(KEY, MODELS.haiku, fetch));

    expectUnavailable(error, requestRefused(400, 'key [key] is not valid, use [key]2'));
    expect(inspect(error, { depth: null, showHidden: true })).not.toContain(KEY);
  });

  it('is in nothing that Node prints for an error, whatever Claude writes around it (S2)', async () => {
    const statuses = fc.constantFrom(400, 401, 403, 404, 429, 500, 529);
    await fc.assert(fc.property(statuses, fc.array(fc.string(), { minLength: 2 }), async (status, parts) => {
      const { fetch } = fakeFetch(() => errorAnswer(status, parts.join(KEY)));

      const error = await failureOf(createClaude(KEY, MODELS.haiku, fetch));

      expect(error).toBeInstanceOf(ModelUnavailable);
      expect(inspect(error, { depth: null, showHidden: true })).not.toContain(KEY);
    }));
  });

  it.each([
    { given: 'missing', key: undefined, saved: undefined },
    { given: 'empty', key: '', saved: undefined },
    { given: 'missing, but the environment has one', key: undefined, saved: 'other-one' },
    { given: 'empty, but the environment has one', key: '', saved: 'other-one' },
    { given: 'only spaces', key: '   ', saved: undefined },
    { given: 'only tabs', key: '\t\t', saved: undefined },
    { given: 'only line breaks', key: '\r\n\n', saved: undefined },
    { given: 'blank, but the environment has one', key: ' \n', saved: 'other-one' },
  ])('is refused before anything is sent if it is $given (S4)', ({ key, saved }) => {
    vi.stubEnv('ANTHROPIC_API_KEY', saved);
    const { fetch, requests } = fakeFetch(() => goodAnswer('the answer'));

    expectUnavailable(thrownBy(() => createClaude(key, MODELS.haiku, fetch)), NO_KEY);
    expect(requests).toHaveLength(0);
  });

  // The header alone proves nothing for a line break after the key, because the header loses it by itself.
  it.each([
    { around: 'a line break after it', key: 'test-key\n' },
    { around: 'a Windows line break after it', key: 'test-key\r\n' },
    { around: 'a space before it', key: ' test-key' },
    { around: 'U+FEFF, a tab and U+00A0 around it', key: '\ufeff\ttest-key\u00a0' },
  ])('is cleaned before it is sent and before it is replaced in an error, if it has $around (S16)', async ({ key }) => {
    const { fetch, requests } = fakeFetch(() => errorAnswer(400, 'key test-key is not valid'));

    const error = await failureOf(createClaude(key, MODELS.haiku, fetch));

    expect(theOnly(requests).headers.get('authorization')).toBe('Bearer test-key');
    expectUnavailable(error, requestRefused(400, 'key [key] is not valid'));
    expect(inspect(error, { depth: null, showHidden: true })).not.toContain(KEY);
  });

  // The wrong character comes after test-key and never in its middle, because then the last check would always pass.
  const wrongInside = [
    { what: 'a line break', character: '\n' },
    { what: 'a space', character: ' ' },
    { what: 'the control character U+007F', character: '\u007f' },
    { what: 'a no-break space', character: '\u00a0' },
    { what: 'a letter with an accent', character: 'é' },
    { what: 'a zero-width space', character: '\u200b' },
    { what: 'an emoji', character: '\u{1f4aa}' },
  ].map(({ what, character }) => ({ what: `${what} inside`, key: `test-key${character}30` }));

  it.each([
    ...wrongInside,
    { what: 'a zero-width space at its end', key: 'test-key\u200b' }, // trim() does not remove it.
  ])('is refused before anything is sent, and is not in the error, if it has $what (S17)', ({ key }) => {
    const { fetch, requests } = fakeFetch(() => goodAnswer('the answer'));

    const error = thrownBy(() => createClaude(key, MODELS.haiku, fetch));

    expectUnavailable(error, BAD_KEY);
    expect(requests).toHaveLength(0);
    expect(inspect(error, { depth: null, showHidden: true })).not.toContain(KEY);
  });

  it('is sent as it is if it has all 94 visible ASCII characters (S17)', async () => {
    const key = Array.from({ length: 94 }, (_, i) => String.fromCharCode(0x21 + i)).join('');
    const { fetch, requests } = fakeFetch(() => goodAnswer('the answer'));

    await createClaude(key, MODELS.haiku, fetch)(request);

    expect(theOnly(requests).headers.get('authorization')).toBe(`Bearer ${key}`);
  });

  it('is the only one that is sent, even if the environment has others (S4)', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'other-one');
    vi.stubEnv('ANTHROPIC_AUTH_TOKEN', 'other-two');
    const { fetch, requests } = fakeFetch(() => goodAnswer('the answer'));

    await createClaude(KEY, MODELS.haiku, fetch)(request);

    const { headers } = theOnly(requests);
    const values = [...headers.values()].join('\n');
    expect(headers.get('authorization')).toBe('Bearer test-key');
    expect(values).not.toContain('other-one');
    expect(values).not.toContain('other-two');
  });

  // The package adds the headers of ANTHROPIC_CUSTOM_HEADERS, one per line, after its own.
  it.each([
    { what: 'another authorization', lines: ['Authorization: Bearer other-one'] },
    { what: 'an x-api-key', lines: ['x-api-key: other-one'] },
    { what: 'both', lines: ['Authorization: Bearer other-one', 'X-Api-Key: other-one'] },
    { what: 'two spellings of authorization', lines: ['authorization: Bearer other-one', 'Authorization: Bearer other-one'] },
    { what: 'the same two in the other order', lines: ['Authorization: Bearer other-one', 'authorization: Bearer other-one'] },
  ])('is the only one that is sent, even if the headers in the environment have $what (S4)', async ({ lines }) => {
    vi.stubEnv('ANTHROPIC_CUSTOM_HEADERS', lines.join('\n'));
    const { fetch, requests } = fakeFetch(() => goodAnswer('the answer'));

    await createClaude(KEY, MODELS.haiku, fetch)(request);

    const { headers } = theOnly(requests);
    expect(headers.get('authorization')).toBe('Bearer test-key');
    expect([...headers.values()].join('\n')).not.toContain('other-one');
  });

  it('is the only one that is sent, however often and in whatever capitals the environment names the headers (S4)', async () => {
    // The usual spellings are there by name, because random capitals almost never give them.
    const usual = fc.constantFrom('authorization', 'Authorization', 'x-api-key', 'X-Api-Key');
    const name = fc.oneof(usual, fc.mixedCase(fc.constantFrom('authorization', 'x-api-key')));
    await fc.assert(fc.property(fc.array(name, { minLength: 1 }), async (names) => {
      vi.stubEnv('ANTHROPIC_CUSTOM_HEADERS', names.map((each) => `${each}: Bearer other-one`).join('\n'));
      const { fetch, requests } = fakeFetch(() => goodAnswer('the answer'));

      await createClaude(KEY, MODELS.haiku, fetch)(request);

      const { headers } = theOnly(requests);
      expect(headers.get('authorization')).toBe('Bearer test-key');
      expect([...headers.values()].join('\n')).not.toContain('other-one');
    }));
  });
});

describe('the environment', () => {
  it('cannot make a call start a trace, even if it asks for the content in traces (S18)', async () => {
    vi.stubEnv('ANTHROPIC_OPEN_TELEMETRY', 'true');
    vi.stubEnv('ANTHROPIC_OPEN_TELEMETRY_PROPAGATION', 'true');
    vi.stubEnv('ANTHROPIC_OPEN_TELEMETRY_TRACES_CONTENT_MODE', 'content');
    vi.stubEnv('ANTHROPIC_OPEN_TELEMETRY_TRACES_MAX_CONTENT_BYTES', '1000000');
    // It is installed because Anthropic's package needs it. Loaded here, so that only this test fails if it is gone.
    const { trace } = await import('@opentelemetry/api');
    const startSpan = vi.fn(() => trace.wrapSpanContext({ traceId: '1'.repeat(32), spanId: '1'.repeat(16), traceFlags: 1 }));
    const startActiveSpan = vi.fn();
    const { fetch, requests } = fakeFetch(() => goodAnswer('the answer'));

    // false means that another collector is there, and then this one would see nothing.
    expect(trace.setGlobalTracerProvider({ getTracer: () => ({ startSpan, startActiveSpan }) })).toBe(true);
    try {
      await createClaude(KEY, MODELS.haiku, fetch)(request);
    } finally {
      trace.disable();
    }

    expect(requests).toHaveLength(1);
    expect(startSpan).not.toHaveBeenCalled();
    expect(startActiveSpan).not.toHaveBeenCalled();
  });

  // If this test fails, a new version of Anthropic's package reads another variable. Find out what the variable does,
  // set it in code if it could give away the key or a chat, and only then add it here, with a comment that says what it does.
  it('is read only for the variables in this list (S23)', async () => {
    // Made before the watching starts: at the first Response, Node loads its own code for fetch and can read FORCE_COLOR.
    const good = goodAnswer('the answer');
    const refusal = errorAnswer(400, 'model not found');
    const working = fakeFetch(() => good);
    const refusing = fakeFetch(() => refusal);
    let answer: unknown;
    let error: unknown;

    const names = await variablesReadBy(async () => {
      answer = await createClaude(KEY, MODELS.haiku, working.fetch)(request);
      error = await failureOf(createClaude(KEY, MODELS.haiku, refusing.fetch));
    });

    expect(answer).toEqual({ stopReason: 'end_turn', text: 'the answer' });
    expectUnavailable(error, requestRefused(400, 'model not found'));
    expect(names).toEqual(new Set([
      'ANTHROPIC_CUSTOM_HEADERS', // Adds headers to every request. The two that can carry a key are set in code, and those win.
      'ANTHROPIC_WEBHOOK_SIGNING_KEY', // Has no effect on a call. It is only for checking webhooks, which the reader does not use.
    ]));
  });
});
