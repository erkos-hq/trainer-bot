import { BotStop } from './telegram.ts';

// The errors are fixed texts, so that they say nothing about the given value.
const NO_KEY = 'The bot key is missing. Put it into .env as TELEGRAM_BOT_TOKEN. You get it from @BotFather in Telegram.';
const NOT_A_KEY = 'TELEGRAM_BOT_TOKEN in .env does not look like a bot key. Copy it again from @BotFather.';
const NO_TRAINER = "The bot does not know who the trainer is. Put the number of the trainer's Telegram account into .env as TRAINER_TELEGRAM_ID. README.md says how to find it.";
const NOT_A_TRAINER = "TRAINER_TELEGRAM_ID in .env must be the number of the trainer's Telegram account, with only digits. It is not the phone number, the @username or the number of the bot. README.md says how to find it.";

/** The bot key without the spaces and line breaks around it. It becomes a part of an address, so no other character may be in it. */
export function readBotKey(given: string | undefined): string {
  const botKey = given?.trim() ?? '';
  if (botKey === '') throw new BotStop(NO_KEY);
  if (!/^\d+:[\w-]+$/.test(botKey)) throw new BotStop(NOT_A_KEY);
  return botKey;
}

/** The number of the trainer's account. The number of the bot is easy to paste by mistake, so it is refused. */
export function readTrainer(given: string | undefined, botKey: string): number {
  const digits = given?.trim() ?? '';
  if (digits === '') throw new BotStop(NO_TRAINER);
  const trainer = Number(digits);
  const botNumber = botKey.slice(0, botKey.indexOf(':'));
  if (!/^[1-9]\d*$/.test(digits) || !Number.isSafeInteger(trainer) || digits === botNumber) throw new BotStop(NOT_A_TRAINER);
  return trainer;
}
