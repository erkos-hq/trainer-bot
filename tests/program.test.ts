// The whole program, from the settings to the terminal, and the command that starts it. No test in this file calls Telegram.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { realClock, runProgram } from '../src/bot/program.ts';
import { fakeFetch } from './fake-fetch.ts';
import { accepted, BOT_KEY, message, refused, theBot } from './fake-telegram.ts';

// Code that forgets the given network cannot reach Telegram either. Nothing in this file takes this one away.
vi.stubGlobal('fetch', () => Promise.reject(new TypeError('This test has no network.')));

const NO_KEY = 'The bot key is missing. Put it into .env as TELEGRAM_BOT_TOKEN. You get it from @BotFather in Telegram.'; // S1
const KEY_REFUSED = 'Telegram refused the bot key. Copy the current one from @BotFather into .env and start again.'; // S3
const NO_TRAINER = 'The bot does not know who the trainer is. Put the number of the trainer\'s Telegram account into .env as TRAINER_TELEGRAM_ID. README.md says how to find it.'; // S4
const RUNNING = 'Running as @treino_bot. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.'; // T1

// Local time, so that the lines are the same in every time zone.
const NOW = new Date(2026, 11, 29, 18, 5, 12);
const TIME = '2026-12-29 18:05:12';

let log: MockInstance<typeof console.log>;

beforeEach(() => {
  process.exitCode = undefined;
  log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
});

afterEach(() => {
  process.exitCode = undefined;
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** A network that gives these responses in this order, and then 401, so that the bot always ends. */
function network(...responses: Response[]): ReturnType<typeof fakeFetch> {
  return fakeFetch(() => responses.shift() ?? refused(401));
}

describe('the program', () => {
  it('runs the bot with the two settings, and shows each line with the local time before it', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    // No lost connection here: the real clock would really wait.
    const { fetch, requests } = network(theBot(), accepted([message(1, 7, 'oi')]), accepted({}));

    await runProgram({ TELEGRAM_BOT_TOKEN: BOT_KEY, TRAINER_TELEGRAM_ID: '7' }, fetch);

    expect(log.mock.calls).toEqual([[`${TIME} ${RUNNING}`], [`${TIME} ${KEY_REFUSED}`]]);
    expect(process.exitCode).toBe(1);
    expect(requests.map(({ url }) => url)).toEqual(
      ['getMe', 'getUpdates', 'sendMessage', 'getUpdates'].map((method) => `https://api.telegram.org/bot${BOT_KEY}/${method}`),
    );
    expect(JSON.parse(requests[2]?.body ?? '')).toMatchObject({ chat_id: 7 });
  });

  it.each([
    ['no settings', {}, NO_KEY],
    ['only the bot key', { TELEGRAM_BOT_TOKEN: BOT_KEY }, NO_TRAINER],
  ])('with %s, says what is missing and does not call Telegram', async (_case, env, text) => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });
    const { fetch, requests } = network();

    await runProgram(env, fetch);

    expect(log.mock.calls).toEqual([[`${TIME} ${text}`]]);
    expect(process.exitCode).toBe(1);
    expect(requests).toEqual([]);
  });

  it('throws another error again, prints nothing and sets no exit code', async () => {
    const broken = new RangeError('broken');
    const env: NodeJS.ProcessEnv = {
      get TELEGRAM_BOT_TOKEN(): never {
        throw broken;
      },
    };
    const { fetch } = network();

    await expect(runProgram(env, fetch)).rejects.toBe(broken);

    expect(log).not.toHaveBeenCalled();
    expect(process.exitCode).toBeUndefined();
  });
});

describe('the real clock', () => {
  it('gives the current time', () => {
    vi.useFakeTimers({ toFake: ['Date'], now: NOW });

    expect(realClock.now()).toBe(NOW.getTime());
  });

  it('waits for the given time', async () => {
    const before = performance.now();

    await realClock.wait(50);

    // Less than 50, because a timer can run a moment early.
    expect(performance.now() - before).toBeGreaterThanOrEqual(40);
  });

  it('gives a limit that is aborted after the given time', async () => {
    const signal = realClock.limit(10);
    expect(signal.aborted).toBe(false);

    await realClock.wait(50);

    expect(signal.aborted).toBe(true);
    expect(signal.reason).toMatchObject({ name: 'TimeoutError' });
  });
});

describe('the start of the program', () => {
  it('has a command that empties NODE_DEBUG and reads .env if it is there (R4)', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { scripts: { start?: string } };

    expect(manifest.scripts.start).toBe('NODE_DEBUG= node --env-file-if-exists=.env src/start-bot.ts');
  });

  // NEVER start this file with a bot key, and never pass process.env to it. It would call Telegram.
  it('stops without settings with the exit code 1, and says that the bot key is missing', () => {
    const file = fileURLToPath(new URL('../src/start-bot.ts', import.meta.url));

    const result = spawnSync(process.execPath, [file], { env: {}, encoding: 'utf8', timeout: 20_000 });

    expect(result.status).toBe(1);
    // The first 20 characters are the date, the time and a space.
    expect(result.stdout.slice(20)).toBe(`${NO_KEY}\n`);
  }, 30_000);
});
