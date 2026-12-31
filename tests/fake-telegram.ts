// Takes the place of Telegram, the clock and the terminal, in the tests and in the scenarios of the bot.
// The calls go through the real src/bot/telegram.ts. Only the network behind it is fake.
import { createTelegram, type Clock, type Telegram } from '../src/bot/telegram.ts';
import { fakeFetch, type SentRequest } from './fake-fetch.ts';

/** An invented key. The secret part is the one after the colon. */
export const BOT_KEY = '123:fake-key';

const MOST_WAITS = 1000;

/** One response of Telegram, or `null` for no connection. */
export type Step = Response | null;

/** `method` is the last part of the address, and `content` is the JSON text of the call. */
export interface Call { method: string; content: Record<string, unknown> }

/** Telegram's response when all is well. A response can be read only once, so every call needs a new one. */
export function accepted(result: unknown): Response {
  return Response.json({ ok: true, result });
}

/** Telegram's response when it refuses a call. */
export function refused(status: number, description?: string, parameters?: Record<string, unknown>): Response {
  return Response.json({ ok: false, error_code: status, description, parameters }, { status });
}

/** The response to getMe. */
export function theBot(): Response {
  return accepted({ id: 123, is_bot: true, username: 'treino_bot' });
}

/** An update with a message. With `text` null, it is a photo. */
export function message(id: number, from: number, text: string | null, type = 'private'): Record<string, unknown> {
  const content = text === null ? { photo: [{ file_id: 'x' }] } : { text };
  const chat = { id: type === 'private' ? from : -100, type };
  return { update_id: id, message: { message_id: id, from: { id: from }, chat, ...content } };
}

/** What Node's fetch throws without a connection. The address, with the key in it, is in the message and in the cause. */
function noConnection(address: string): TypeError {
  const cause = Object.assign(new Error(`getaddrinfo ENOTFOUND ${address}`), { code: 'ENOTFOUND' });
  return new TypeError(`fetch failed: ${address}`, { cause });
}

export interface FakeWorld {
  telegram: Telegram;
  clock: Clock;
  print: (line: string) => void;
  /** Every call to Telegram, also one for which no response was planned. */
  calls: Call[];
  requests: SentRequest[];
  lines: string[];
  /** In seconds. */
  waits: number[];
  /** In seconds. */
  limits: number[];
  /** Moves the clock. */
  pass: (seconds: number) => void;
}

/**
 * `steps` are the responses in the order of the calls, whatever their method. A function runs when its call arrives.
 * After the last one, every call gets a 401. That ends the endless loop of the bot, so each test can end.
 */
export function fakeWorld(steps: readonly (Step | (() => Step))[]): FakeWorld {
  const calls: Call[] = [];
  const lines: string[] = [];
  const waits: number[] = [];
  const limits: number[] = [];
  let now = 0;

  const clock: Clock = {
    now: () => now,
    wait: async (milliseconds: number) => {
      // Without this end and the turn below, a bot that tries again after a 401 by mistake would hang the whole test run.
      if (waits.length >= MOST_WAITS) throw new Error(`The bot has waited ${String(MOST_WAITS)} times and still goes on.`);
      waits.push(milliseconds / 1000);
      now += milliseconds;
      await new Promise<void>((resolve) => { setImmediate(resolve); });
    },
    limit: (milliseconds: number) => {
      limits.push(milliseconds / 1000);
      return new AbortController().signal;
    },
  };

  const { fetch, requests } = fakeFetch(({ url, body }) => {
    calls.push({ method: url.split('/').at(-1) ?? '', content: JSON.parse(body) as Record<string, unknown> });
    const planned = steps.at(calls.length - 1);
    if (planned === undefined) return refused(401, 'Unauthorized');
    const step = typeof planned === 'function' ? planned() : planned;
    if (step === null) throw noConnection(url);
    return step;
  });

  return {
    telegram: createTelegram({ botKey: BOT_KEY, fetch, clock }),
    clock,
    print: (line: string) => { lines.push(line); },
    calls,
    requests,
    lines,
    waits,
    limits,
    pass: (seconds: number) => { now += seconds * 1000; },
  };
}
