// The checks of the two settings: the bot key and the trainer's account number.
import { inspect } from 'node:util';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { readBotKey, readTrainer } from '../src/bot/settings.ts';
import { BotStop } from '../src/bot/telegram.ts';
import { BOT_KEY } from './fake-telegram.ts';

const NO_KEY = 'The bot key is missing. Put it into .env as TELEGRAM_BOT_TOKEN. You get it from @BotFather in Telegram.'; // S1
const NOT_A_KEY = 'TELEGRAM_BOT_TOKEN in .env does not look like a bot key. Copy it again from @BotFather.'; // S2
const NO_TRAINER = 'The bot does not know who the trainer is. Put the number of the trainer\'s Telegram account into .env as TRAINER_TELEGRAM_ID. README.md says how to find it.'; // S4
const NOT_A_NUMBER = 'TRAINER_TELEGRAM_ID in .env must be the number of the trainer\'s Telegram account, with only digits. It is not the phone number, the @username or the number of the bot. README.md says how to find it.'; // S5

/** The number of the bot, the part of the key before the colon. */
const BOT_NUMBER = 123;

function thrownBy(act: () => unknown): unknown {
  try {
    act();
  } catch (error) {
    return error;
  }
  throw new Error('Nothing was thrown.');
}

function expectStop(error: unknown, text: string): void {
  expect(error).toBeInstanceOf(BotStop);
  expect(error).toMatchObject({ name: 'BotStop', message: text });
}

describe('the bot key', () => {
  it('is taken as it is', () => {
    expect(readBotKey(BOT_KEY)).toBe(BOT_KEY);
  });

  it('is cleaned of spaces and line breaks around it', () => {
    expect(readBotKey(` ${BOT_KEY}\n`)).toBe(BOT_KEY);
  });

  it('can have capital letters, digits, _ and - after the colon', () => {
    const key = `${BOT_KEY}_AZ-09`;

    expect(readBotKey(key)).toBe(key);
  });

  it.each([
    ['not set', undefined],
    ['empty', ''],
    ['only spaces', '   '],
  ])('is missing if it is %s (S1)', (_case, given) => {
    expectStop(thrownBy(() => readBotKey(given)), NO_KEY);
  });

  it.each([
    ['no colon', '123fake-key'],
    ['nothing before the colon', ':fake-key'],
    ['nothing after the colon', '123:'],
    ['a letter before the digits', `x${BOT_KEY}`],
    ['a letter between the digits and the colon', '12x:fake-key'],
    ['a /', `${BOT_KEY}/x`],
    ['a ?', `${BOT_KEY}?x`],
    ['a #', `${BOT_KEY}#x`],
    ['a %', `${BOT_KEY}%x`],
    ['an é', `${BOT_KEY}é`],
    ['a space inside', `${BOT_KEY} x`],
    ['a line break inside', `${BOT_KEY}\nx`],
    ['a second colon', `${BOT_KEY}:x`],
  ])('is refused with %s, and is not in the error (S2, R3)', (_case, given) => {
    const error = thrownBy(() => readBotKey(given));

    expectStop(error, NOT_A_KEY);
    expect(inspect(error, { depth: null, showHidden: true })).not.toContain('fake-key');
  });
});

describe('the number of the trainer', () => {
  it('is cleaned of spaces around it, and is a number', () => {
    expect(readTrainer(' 7 ', BOT_KEY)).toBe(7);
  });

  it.each([
    ['the largest number with 52 bits', 4503599627370495],
    ['the largest number that is exact', Number.MAX_SAFE_INTEGER],
    ['a number with which the number of the bot begins', 12],
    ['a number that begins with the number of the bot', 1234],
  ])('can be %s', (_case, number) => {
    expect(readTrainer(String(number), BOT_KEY)).toBe(number);
  });

  it('can be every exact whole number from 1, except the number of the bot', async () => {
    const numbers = fc.integer({ min: 1, max: Number.MAX_SAFE_INTEGER }).filter((number) => number !== BOT_NUMBER);

    await fc.assert(fc.property(numbers, (number) => {
      expect(readTrainer(String(number), BOT_KEY)).toBe(number);
    }));
  });

  it.each([
    ['not set', undefined],
    ['empty', ''],
    ['only spaces', '   '],
  ])('is missing if it is %s (S4)', (_case, given) => {
    expectStop(thrownBy(() => readTrainer(given, BOT_KEY)), NO_TRAINER);
  });

  it.each([
    '@leo',
    '-7',
    '07',
    '0',
    '7.5',
    '7e3',
    '0x7',
    'x7',
    '7x',
    '+5511999990000',
    '7 8',
    '7,123',
    '12345678901234567',
    '9007199254740992',
  ])('is refused as %j (S5, R5)', (given) => {
    expectStop(thrownBy(() => readTrainer(given, BOT_KEY)), NOT_A_NUMBER);
  });

  it.each(['123', ' 123\n'])('is refused if it is the number of the bot, as %j (S5, R5)', (given) => {
    expectStop(thrownBy(() => readTrainer(given, BOT_KEY)), NOT_A_NUMBER);
  });
});
