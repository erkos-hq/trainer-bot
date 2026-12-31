// The bot itself: who gets an answer, the order of the calls, the waits and the lines. No test in this file calls Telegram.
import * as fc from 'fast-check';
import { describe, expect, it, vi } from 'vitest';
import { runBot } from '../src/bot/bot.ts';
import { BotStop, type Telegram } from '../src/bot/telegram.ts';
import { accepted, fakeWorld, message, refused, theBot, type Call, type FakeWorld, type Step } from './fake-telegram.ts';

// Code that forgets the given network cannot reach Telegram either. Nothing in this file takes this one away.
vi.stubGlobal('fetch', () => Promise.reject(new TypeError('This test has no network.')));

const TRAINER = 7;
const ANSWER = 'Oi! Estou funcionando, mas ainda não anoto nada. Por enquanto, continue anotando aulas e pagamentos como você já faz.';

const RUNNING = 'Running as @treino_bot. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.'; // T1
const CONNECTED = 'Connected to Telegram.'; // T3
const KEY_REFUSED = 'Telegram refused the bot key. Copy the current one from @BotFather into .env and start again.'; // S3
const ANOTHER_COPY = 'Another copy of the bot has taken over, so this one stops. If you did not start another one, somebody may have the bot key. README.md says what to do.'; // S6

/** T2 */
function notReached(reason: string): string {
  return `Telegram cannot be reached, or does not answer right now (${reason}). The bot keeps trying. You do not have to start it again.`;
}
const NO_CONNECTION = notReached('no connection, ENOTFOUND');

/** T4 */
function ignored(count: number): string {
  return `Ignored private messages from other accounts: ${String(count)}. If the trainer gets no answer, check TRAINER_TELEGRAM_ID in .env. README.md says how to find the number.`;
}

/** T5 */
function notAccepted(details: string): string {
  return `Telegram did not accept the answer to the trainer (${details}). The bot goes on.`;
}

const askName: Call = { method: 'getMe', content: {} };
const answer: Call = { method: 'sendMessage', content: { chat_id: TRAINER, text: ANSWER } };

/** The call of a fetch. Without a first number, it has no field `offset`. */
function fetchFrom(first?: number): Call {
  const offset = first === undefined ? {} : { offset: first };
  return { method: 'getUpdates', content: { ...offset, timeout: 50, allowed_updates: ['message'] } };
}

/** Runs the bot until it stops, and gives the error. After the last planned response, this is S3. */
async function run({ telegram, clock, print }: Pick<FakeWorld, 'telegram' | 'clock' | 'print'>, trainer = TRAINER): Promise<unknown> {
  return await runBot({ telegram, clock, print, trainer }).catch((error: unknown) => error);
}

/** Every test checks how the bot ended. Otherwise a crash could be taken for the normal end. */
function expectStop(error: unknown, text = KEY_REFUSED): void {
  expect(error).toBeInstanceOf(BotStop);
  expect(error).toMatchObject({ name: 'BotStop', message: text });
}

/** A private message with the names of its author, as Telegram really sends it. */
function signed(id: number, from: number, names: { first_name: string; username: string }, text: string): Record<string, unknown> {
  return { update_id: id, message: { message_id: id, from: { id: from, is_bot: false, ...names }, chat: { id: from, type: 'private', ...names }, text } };
}

describe('a list of messages', () => {
  it('gets one answer, and is confirmed after it (R7)', async () => {
    const seen: string[][] = [];
    const world: FakeWorld = fakeWorld([
      theBot(),
      () => {
        seen.push([...world.lines]);
        return accepted([message(1, TRAINER, 'oi'), message(2, TRAINER, null), message(3, 8, 'oi')]);
      },
      () => {
        seen.push([...world.lines]);
        return accepted({});
      },
      accepted([]),
    ]);

    expectStop(await run(world));

    // After the empty list, the last fetch has no number again.
    expect(world.calls).toEqual([askName, fetchFrom(), answer, fetchFrom(4), fetchFrom()]);
    // The first line is there before the first fetch, and the ignored message is counted before the answer is sent.
    expect(seen).toEqual([[RUNNING], [RUNNING, ignored(1)]]);
    expect(world.lines).toEqual([RUNNING, ignored(1)]);
    expect(world.waits).toEqual([]);
  });

  it('gets its own answer each time', async () => {
    const world = fakeWorld([theBot(), accepted([message(1, TRAINER, 'oi')]), accepted({}), accepted([message(2, TRAINER, 'oi')]), accepted({})]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), answer, fetchFrom(2), answer, fetchFrom(3)]);
    expect(world.lines).toEqual([RUNNING]);
  });

  // After a week without a message, Telegram may go on with a lower number.
  it('can have lower numbers than the one before', async () => {
    const world = fakeWorld([theBot(), accepted([message(900, 8, 'oi')]), accepted([]), accepted([message(5, TRAINER, 'oi')]), accepted({})]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), fetchFrom(901), fetchFrom(), answer, fetchFrom(6)]);
  });
});

describe('who gets an answer', () => {
  it('is not a stranger (R1)', async () => {
    const world = fakeWorld([theBot(), accepted([message(1, 8, 'oi')])]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), fetchFrom(2)]);
    expect(world.lines).toEqual([RUNNING, ignored(1)]);
  });

  it.each(['group', 'supergroup'])('is nobody in a %s, also not the trainer, and nothing is counted (R1)', async (type) => {
    const world = fakeWorld([theBot(), accepted([message(1, TRAINER, 'oi', type), message(2, 8, 'oi', type)])]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), fetchFrom(3)]);
    expect(world.lines).toEqual([RUNNING]);
  });

  const names = { first_name: 'Léo', username: 'leo' };

  it("is not a stranger with the trainer's names (R2)", async () => {
    const world = fakeWorld([theBot(), accepted([signed(1, 8, names, 'oi')])]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), fetchFrom(2)]);
    expect(world.lines).toEqual([RUNNING, ignored(1)]);
  });

  it("is not a stranger with the trainer's names, also after the bot has seen the trainer (R2)", async () => {
    const world = fakeWorld([theBot(), accepted([signed(1, TRAINER, names, 'oi')]), accepted({}), accepted([signed(2, 8, names, 'oi')])]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), answer, fetchFrom(2), fetchFrom(3)]);
    expect(world.lines).toEqual([RUNNING, ignored(1)]);
  });

  const chat = { id: TRAINER, type: 'private' };

  it.each([
    { what: 'without a message', update: {} },
    { what: 'with an edited message', update: { edited_message: { message_id: 1, from: { id: TRAINER }, chat, text: 'oi' } } },
    { what: 'without an author', update: { message: { message_id: 1, chat, text: 'oi' } } },
  ])('is nobody for an update $what, and the bot goes on', async ({ update }) => {
    const world = fakeWorld([theBot(), accepted([{ update_id: 1, ...update }]), accepted([message(2, TRAINER, 'oi')]), accepted({})]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), fetchFrom(2), answer, fetchFrom(3)]);
    expect(world.lines).toEqual([RUNNING]);
  });

  describe('in any list', () => {
    interface Written { from: number; type: string }
    /** `null` is an update without a message. */
    type Entry = Written | null;

    const stranger: fc.Arbitrary<Entry> = fc.record({
      from: fc.integer({ min: 1 }).filter((from) => from !== TRAINER),
      type: fc.constantFrom('private', 'group', 'supergroup'),
    });
    const trainerInGroup: fc.Arbitrary<Entry> = fc.record({ from: fc.constant(TRAINER), type: fc.constantFrom('group', 'supergroup') });
    const fromTheTrainer: Entry = { from: TRAINER, type: 'private' };
    const noAnswer = fc.oneof(stranger, trainerInGroup, fc.constant(null));
    const anything = fc.oneof(noAnswer, fc.constant(fromTheTrainer));

    /** The numbers have gaps, so that a bot that counts the messages is noticed. */
    function numberAt(index: number): number {
      return 5 + 3 * index;
    }

    function listOf(entries: readonly Entry[]): Record<string, unknown>[] {
      return entries.map((entry, index) => {
        const id = numberAt(index);
        return entry === null ? { update_id: id } : message(id, entry.from, 'oi', entry.type);
      });
    }

    it('is nobody without a private message of the trainer (R1)', async () => {
      await fc.assert(fc.property(fc.array(noAnswer, { minLength: 1 }), async (entries) => {
        const world = fakeWorld([theBot(), accepted(listOf(entries))]);

        expectStop(await run(world));

        expect(world.calls).toEqual([askName, fetchFrom(), fetchFrom(numberAt(entries.length - 1) + 1)]);
      }));
    });

    it('is the trainer, once, wherever the message is in the list (R7)', async () => {
      await fc.assert(fc.property(fc.array(anything), fc.array(anything), async (before, after) => {
        const entries = [...before, fromTheTrainer, ...after];
        const world = fakeWorld([theBot(), accepted(listOf(entries)), accepted({})]);

        expectStop(await run(world));

        expect(world.calls).toEqual([askName, fetchFrom(), answer, fetchFrom(numberAt(entries.length - 1) + 1)]);
      }));
    });
  });
});

describe('the line about ignored messages', () => {
  interface TimedFetch { after: number; updates: Record<string, unknown>[] }

  /** `seen` has the lines at the moment of each fetch. So a line that comes too early or too late is noticed. */
  function timedWorld(fetches: readonly TimedFetch[]): { world: FakeWorld; seen: string[][] } {
    const seen: string[][] = [];
    const steps = fetches.map(({ after, updates }) => (): Step => {
      seen.push([...world.lines]);
      world.pass(after);
      return accepted(updates);
    });
    const world: FakeWorld = fakeWorld([theBot(), ...steps]);
    return { world, seen };
  }

  it('comes at once, and then at most once an hour, also after an empty list (R5)', async () => {
    const { world, seen } = timedWorld([
      { after: 0, updates: [message(1, 8, 'oi')] },
      { after: 3599, updates: [message(2, 8, 'oi'), message(3, 9, 'oi')] },
      { after: 1, updates: [] },
      { after: 7200, updates: [] },
    ]);

    expectStop(await run(world));

    expect(seen).toEqual([
      [RUNNING],
      [RUNNING, ignored(1)],
      [RUNNING, ignored(1)],
      [RUNNING, ignored(1), ignored(2)],
    ]);
    expect(world.lines).toEqual([RUNNING, ignored(1), ignored(2)]);
  });

  it('counts the hour from the last line, and not from the first', async () => {
    const { world, seen } = timedWorld([
      { after: 0, updates: [message(1, 8, 'oi')] },
      { after: 5000, updates: [message(2, 8, 'oi')] },
      { after: 3599, updates: [message(3, 8, 'oi'), message(4, 8, 'oi'), message(5, 8, 'oi')] },
      { after: 1, updates: [] },
    ]);

    expectStop(await run(world));

    expect(seen).toEqual([
      [RUNNING],
      [RUNNING, ignored(1)],
      [RUNNING, ignored(1), ignored(1)],
      [RUNNING, ignored(1), ignored(1)],
    ]);
    expect(world.lines).toEqual([RUNNING, ignored(1), ignored(1), ignored(3)]);
  });
});

describe('the lines in the terminal (R6)', () => {
  it('have no text of a message, and no name or account number of a person', async () => {
    const trainer = 77001;
    const world = fakeWorld([
      theBot(),
      null,
      accepted([
        signed(1, trainer, { first_name: 'Léo', username: 'leo_treino' }, 'segredo'),
        signed(2, 88002, { first_name: 'Paula', username: 'paula_corre' }, 'segredo'),
      ]),
      refused(403, 'Forbidden: bot was blocked by the user'),
    ]);

    expectStop(await run(world, trainer));

    // The answer went to this trainer, and each kind of line was shown. So there was something to look at.
    expect(world.calls).toContainEqual({ method: 'sendMessage', content: { chat_id: trainer, text: ANSWER } });
    expect(world.lines).toEqual([RUNNING, NO_CONNECTION, CONNECTED, ignored(1), notAccepted('403: Forbidden: bot was blocked by the user')]);
    for (const word of ['segredo', '77001', '88002', 'Léo', 'leo_treino', 'Paula', 'paula_corre']) {
      expect(world.lines.join('\n')).not.toContain(word);
    }
  });
});

describe('a lost connection', () => {
  /** One failed call: a 429 that asks for a wait, or no connection if `asked` is null. */
  function failure(asked: number | null): Step {
    return asked === null ? null : refused(429, 'Too Many Requests', { retry_after: asked });
  }

  it('gives growing waits up to 60 seconds, and after a call that worked they start again (R8)', async () => {
    const eight = Array.from({ length: 8 }, () => null);
    const world = fakeWorld([theBot(), ...eight, accepted([]), null, accepted([])]);

    expectStop(await run(world));

    expect(world.waits).toEqual([1, 2, 4, 8, 16, 32, 60, 60, 1]);
    expect(world.lines).toEqual([RUNNING, NO_CONNECTION, CONNECTED, NO_CONNECTION, CONNECTED]);
  });

  it('is shown at the first failure, and its end at the first call that works', async () => {
    const seen: string[][] = [];
    const world: FakeWorld = fakeWorld([
      theBot(),
      null,
      () => {
        seen.push([...world.lines]);
        return null;
      },
      () => {
        seen.push([...world.lines]);
        return accepted([]);
      },
      () => {
        seen.push([...world.lines]);
        return accepted([]);
      },
    ]);

    expectStop(await run(world));

    expect(seen).toEqual([[RUNNING, NO_CONNECTION], [RUNNING, NO_CONNECTION], [RUNNING, NO_CONNECTION, CONNECTED]]);
    expect(world.lines).toEqual([RUNNING, NO_CONNECTION, CONNECTED]);
  });

  it('can be there at the start', async () => {
    const world = fakeWorld([null, null, theBot()]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, askName, askName, fetchFrom()]);
    expect(world.waits).toEqual([1, 2]);
    expect(world.lines).toEqual([NO_CONNECTION, CONNECTED, RUNNING]);
  });

  it('repeats the same fetch, so no message gets lost (R7)', async () => {
    const world = fakeWorld([theBot(), accepted([message(5, TRAINER, 'oi')]), accepted({}), null, null, accepted([])]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), answer, fetchFrom(6), fetchFrom(6), fetchFrom(6), fetchFrom()]);
  });

  it('is not over if Telegram then refuses the key', async () => {
    const world = fakeWorld([theBot(), null, refused(401, 'Unauthorized')]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), fetchFrom()]);
    expect(world.lines).toEqual([RUNNING, NO_CONNECTION]);
  });

  it.each([
    { asked: [90, null], waits: [90, 2] },
    { asked: [0], waits: [1] },
    { asked: [-5], waits: [1] },
    { asked: [3600], waits: [3600] },
    { asked: [3601], waits: [3600] },
    { asked: [1_000_000_000_000], waits: [3600] },
    { asked: [null, null, 3], waits: [1, 2, 4] },
    { asked: [null, null, 5], waits: [1, 2, 5] },
  ])('gives the waits $waits if Telegram asks for $asked (R8)', async ({ asked, waits }) => {
    const world = fakeWorld([theBot(), ...asked.map(failure), accepted([])]);

    expectStop(await run(world));

    expect(world.waits).toEqual(waits);
    expect(world.lines).toEqual([RUNNING, asked[0] === null ? NO_CONNECTION : notReached('status 429'), CONNECTED]);
  });

  it('never gives a shorter wait than the row or Telegram asks for, and never one over an hour (R8)', async () => {
    const row = [1, 2, 4, 8, 16, 32];
    const wish = fc.oneof(fc.constant(null), fc.integer({ min: -10, max: 4000 }), fc.maxSafeInteger());
    await fc.assert(fc.property(fc.array(wish, { minLength: 1, maxLength: 10 }), async (asked) => {
      const world = fakeWorld([theBot(), ...asked.map(failure), accepted([])]);

      expectStop(await run(world));

      expect(world.waits).toHaveLength(asked.length);
      for (const [index, seconds] of asked.entries()) {
        const step = row.at(index) ?? 60;
        const wanted = Math.min(seconds ?? 0, 3600);
        const wait = world.waits.at(index);
        expect([step, wanted]).toContain(wait);
        expect(wait).toBeGreaterThanOrEqual(step);
        expect(wait).toBeGreaterThanOrEqual(wanted);
      }
    }));
  });
});

describe('a fetch that Telegram refuses', () => {
  it('with 400 is a lost connection, and the bot goes on', async () => {
    const world = fakeWorld([theBot(), refused(400, 'Bad Request'), accepted([message(1, TRAINER, 'oi')]), accepted({})]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), fetchFrom(), answer, fetchFrom(2)]);
    expect(world.waits).toEqual([1]);
    expect(world.lines).toEqual([RUNNING, notReached('status 400'), CONNECTED]);
  });

  it('with an unreadable list has a wait before the next one (R8)', async () => {
    const { message: content } = message(1, TRAINER, 'oi');
    const world = fakeWorld([theBot(), accepted([{ message: content }]), accepted([{ message: content }]), accepted([])]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), fetchFrom(), fetchFrom(), fetchFrom()]);
    expect(world.waits).toEqual([1, 2]);
    expect(world.lines).toEqual([RUNNING, notReached('unreadable response'), CONNECTED]);
  });

  it('with 409 stops the bot at once, because another copy runs', async () => {
    const world = fakeWorld([theBot(), refused(409, 'Conflict: terminated by other getUpdates request')]);

    expectStop(await run(world), ANOTHER_COPY);

    expect(world.calls).toEqual([askName, fetchFrom()]);
    expect(world.lines).toEqual([RUNNING]);
  });
});

describe('a bot key that Telegram refuses', () => {
  it('stops the bot at the start, before any line', async () => {
    const world = fakeWorld([refused(401, 'Unauthorized')]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName]);
    expect(world.lines).toEqual([]);
  });

  // The error alone proves nothing: the fake refuses the next call with 401 too.
  it('stops the bot while the answer is sent, and no other call follows', async () => {
    const world = fakeWorld([theBot(), accepted([message(1, TRAINER, 'oi')]), refused(401, 'Unauthorized')]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), answer]);
    expect(world.waits).toEqual([]);
    expect(world.lines).toEqual([RUNNING]);
  });
});

describe('an answer that does not get through', () => {
  it('is sent again before the next fetch (R7)', async () => {
    const world = fakeWorld([theBot(), accepted([message(1, TRAINER, 'oi')]), null, accepted({})]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), answer, answer, fetchFrom(2)]);
    expect(world.waits).toEqual([1]);
    expect(world.lines).toEqual([RUNNING, NO_CONNECTION, CONNECTED]);
  });

  it.each([
    { status: 403, text: 'Forbidden: bot was blocked by the user' },
    { status: 421, text: 'Misdirected Request' },
  ])('is not repeated if Telegram refuses it with $status, and the bot goes on (R8)', async ({ status, text }) => {
    const world = fakeWorld([theBot(), accepted([message(1, TRAINER, 'oi')]), refused(status, text), accepted([message(2, TRAINER, 'voltei')]), accepted({})]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), answer, fetchFrom(2), answer, fetchFrom(3)]);
    expect(world.waits).toEqual([]);
    expect(world.lines).toEqual([RUNNING, notAccepted(`${String(status)}: ${text}`)]);
  });

  it('shows that the connection is back before it shows the refusal, and the waits start again', async () => {
    const world = fakeWorld([
      theBot(),
      accepted([message(1, TRAINER, 'oi')]),
      null,
      null,
      refused(403, 'Forbidden: bot was blocked by the user'),
      null,
      accepted([]),
    ]);

    expectStop(await run(world));

    expect(world.calls).toEqual([askName, fetchFrom(), answer, answer, answer, fetchFrom(2), fetchFrom(2), fetchFrom()]);
    expect(world.waits).toEqual([1, 2, 1]);
    expect(world.lines).toEqual([
      RUNNING,
      NO_CONNECTION,
      CONNECTED,
      notAccepted('403: Forbidden: bot was blocked by the user'),
      NO_CONNECTION,
      CONNECTED,
    ]);
  });
});

describe('a mistake in the code', () => {
  const mistake = new RangeError('A mistake in the code.');
  const fail = (): Promise<never> => Promise.reject(mistake);
  const works: Telegram = {
    getName: () => Promise.resolve('treino_bot'),
    // A bot that goes on after the mistake gets another error here, so that the test ends.
    getUpdates: (first: number | null) => first === null
      ? Promise.resolve([{ id: 1, message: { from: TRAINER, isPrivate: true } }])
      : Promise.reject(new Error('The bot went on.')),
    send: () => Promise.resolve(),
  };

  it.each([
    { what: 'the name is asked for', telegram: { ...works, getName: fail }, lines: [] },
    { what: 'the bot fetches', telegram: { ...works, getUpdates: fail }, lines: [RUNNING] },
    { what: 'the answer is sent', telegram: { ...works, send: fail }, lines: [RUNNING] },
  ])('ends the bot with this error if it happens while $what', async ({ telegram, lines }) => {
    const world = fakeWorld([]);

    expect(await run({ ...world, telegram })).toBe(mistake);

    expect(world.waits).toEqual([]);
    expect(world.lines).toEqual(lines);
  });
});
