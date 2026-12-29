import { setTimeout } from 'node:timers/promises';
import { runBot } from './bot.ts';
import { readBotKey, readTrainer } from './settings.ts';
import { BotStop, createTelegram, type Clock } from './telegram.ts';

export const realClock: Clock = {
  now: () => Date.now(),
  wait: (milliseconds) => setTimeout(milliseconds),
  limit: (milliseconds) => AbortSignal.timeout(milliseconds),
};

/** Runs the bot with TELEGRAM_BOT_TOKEN and TRAINER_TELEGRAM_ID from `env`. */
export async function runProgram(env: NodeJS.ProcessEnv, fetch: typeof globalThis.fetch): Promise<void> {
  try {
    const botKey = readBotKey(env.TELEGRAM_BOT_TOKEN);
    const trainer = readTrainer(env.TRAINER_TELEGRAM_ID, botKey);
    const telegram = createTelegram({ botKey, fetch, clock: realClock });
    await runBot({ telegram, trainer, clock: realClock, print });
  } catch (error) {
    if (!(error instanceof BotStop)) throw error;
    print(error.message);
    // Not process.exit(), so that Node can still write the line.
    process.exitCode = 1;
  }
}

/** One line in the terminal, with the local date and time. */
function print(line: string): void {
  console.log(`${new Date().toLocaleString('sv-SE')} ${line}`);
}
