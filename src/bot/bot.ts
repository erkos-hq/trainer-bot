import { createKeepTrying, type KeepTrying, type Tools } from './keep-trying.ts';
import { Refused, type Telegram, type TelegramMessage, type Update } from './telegram.ts';

export interface BotOptions extends Tools { telegram: Telegram; trainer: number }

const ANSWER = 'Oi! Estou funcionando, mas ainda não anoto nada. Por enquanto, continue anotando aulas e pagamentos como você já faz.';
const HOUR = 3_600_000;

/** Never returns. Throws `BotStop` if the program has to end. */
export async function runBot(options: BotOptions): Promise<never> {
  const { telegram, print } = options;
  const keepTrying = createKeepTrying(options);
  const countIgnored = createIgnoredCount(options);

  const name = await keepTrying(() => telegram.getName());
  print(`Running as @${name}. It answers only the trainer. Keep this window open. Ctrl+C stops the bot.`);

  let first: number | null = null;
  for (;;) {
    const updates = await keepTrying(() => telegram.getUpdates(first));
    await handle(updates, options, keepTrying, countIgnored);
    // The next fetch confirms the list. So this comes last, and a message is not lost if the bot stops before its answer.
    const last = updates.at(-1);
    // Without a new message, Telegram may go on with a lower number. An old one could then hide new messages.
    first = last === undefined ? null : last.id + 1;
  }
}

/** One answer for the whole list, if the trainer wrote at least one of the messages. */
async function handle(
  updates: Update[],
  { telegram, trainer, print }: BotOptions,
  keepTrying: KeepTrying,
  countIgnored: (more: number) => void,
): Promise<void> {
  const authors = updates.map(({ message }) => authorOf(message, trainer));
  countIgnored(authors.filter((author) => author === 'other').length);
  if (!authors.includes('trainer')) return;

  try {
    await keepTrying(() => telegram.send(trainer, ANSWER));
  } catch (error) {
    if (!(error instanceof Refused)) throw error;
    print(`Telegram did not accept the answer to the trainer (${error.message}). The bot goes on.`);
  }
}

/** Only the account number counts, and only in a private chat. Everybody can choose their own name. */
function authorOf(message: TelegramMessage | null, trainer: number): 'trainer' | 'other' | null {
  if (!message?.isPrivate) return null;
  return message.from === trainer ? 'trainer' : 'other';
}

/** Shows the number of ignored messages at once, and then at most once an hour. It has to be called after each fetch, also with 0. */
function createIgnoredCount({ clock, print }: Tools): (more: number) => void {
  let count = 0;
  let shownAt: number | null = null;

  return (more) => {
    count += more;
    const now = clock.now();
    if (count === 0 || (shownAt !== null && now - shownAt < HOUR)) return;
    print(`Ignored private messages from other accounts: ${String(count)}. If the trainer gets no answer, check TRAINER_TELEGRAM_ID in .env. README.md says how to find the number.`);
    count = 0;
    shownAt = now;
  };
}
