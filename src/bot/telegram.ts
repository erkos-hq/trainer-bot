/** The program has to end. The message is for the owner. */
export class BotStop extends Error {
  override name = 'BotStop';
}

/** Temporary. The message is a short reason. `seconds` is the wait that Telegram asked for, or null. */
export class TryAgain extends Error {
  override name = 'TryAgain';
  readonly seconds: number | null;

  constructor(reason: string, seconds: number | null = null) {
    super(reason);
    this.seconds = seconds;
  }
}

/** Telegram did not accept the answer to the trainer. The message is "<status>: <Telegram's text>". */
export class Refused extends Error {
  override name = 'Refused';
}

export interface Clock {
  /** In milliseconds, as from Date.now(). */
  now: () => number;
  wait: (milliseconds: number) => Promise<void>;
  /** The signal is aborted after this time. */
  limit: (milliseconds: number) => AbortSignal;
}

/** `from` is the account number of the author. */
export interface TelegramMessage { from: number; isPrivate: boolean }
/** `message` is null if it is not a complete message. */
export interface Update { id: number; message: TelegramMessage | null }

export interface Telegram {
  /** The @username of the bot, without the @. */
  getName: () => Promise<string>;
  getUpdates: (first: number | null) => Promise<Update[]>;
  send: (chat: number, text: string) => Promise<void>;
}
export interface TelegramOptions { botKey: string; fetch: typeof globalThis.fetch; clock: Clock }

const KEY_REFUSED = 'Telegram refused the bot key. Copy the current one from @BotFather into .env and start again.';
const ANOTHER_COPY = 'Another copy of the bot has taken over, so this one stops. If you did not start another one, somebody may have the bot key. README.md says what to do.';
const WEBHOOK = 'A webhook is set for this bot, so Telegram does not give the messages to this program. If you did not set it, somebody may have the bot key. README.md says what to do.';
const UNREADABLE = 'unreadable response';

/** The only place that calls Telegram, and that puts the bot key into an address. */
export function createTelegram({ botKey, fetch, clock }: TelegramOptions): Telegram {
  /** Gives the `result` of Telegram's response. Every failure becomes `TryAgain`, `BotStop` or `Refused`. */
  async function call(method: string, content: Record<string, unknown>, limit = 15_000): Promise<unknown> {
    let answer: unknown;
    try {
      const response = await fetch(`https://api.telegram.org/bot${botKey}/${method}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        redirect: 'error',
        body: JSON.stringify(content),
        signal: clock.limit(limit),
      });
      answer = await response.json();
    } catch (error) {
      // The new error does not mention the original one. Node would print it, and it can contain the address with the key.
      throw new TryAgain(reasonOf(error));
    }

    // The HTTP status does not count. A server between the bot and Telegram could have set it.
    if (isObject(answer) && answer.ok === true) return answer.result;
    if (isObject(answer) && answer.ok === false && typeof answer.error_code === 'number') {
      throw refusalOf(method, answer.error_code, answer, botKey);
    }
    throw new TryAgain(UNREADABLE);
  }

  return {
    getName: async () => {
      const bot = await call('getMe', {});
      // The name is shown in the terminal, so only the letters, digits and _ of a real name pass.
      if (!isObject(bot) || typeof bot.username !== 'string' || !/^\w{1,32}$/.test(bot.username)) throw new TryAgain(UNREADABLE);
      return bot.username;
    },
    getUpdates: async (first) => {
      const offset = first === null ? {} : { offset: first };
      const updates = await call('getUpdates', { ...offset, timeout: 50, allowed_updates: ['message'] }, 60_000);
      if (!Array.isArray(updates)) throw new TryAgain(UNREADABLE);
      return updates.map(readUpdate);
    },
    send: async (chat, text) => {
      await call('sendMessage', { chat_id: chat, text });
    },
  };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** Why a call got no response that can be read. Only the type of the error and a harmless code are used, because the rest can contain the key. */
function reasonOf(error: unknown): string {
  if (error instanceof SyntaxError) return UNREADABLE;
  if (isObject(error) && error.name === 'TimeoutError') return 'no response in time';
  const code = isObject(error) && isObject(error.cause) ? error.cause.code : null;
  return typeof code === 'string' && /^[A-Z0-9_]+$/.test(code) ? `no connection, ${code}` : 'no connection';
}

/** The error for a response in which Telegram refuses the call. */
function refusalOf(method: string, status: number, { description, parameters }: Record<string, unknown>, botKey: string): Error {
  const text = withoutKey(description, botKey);
  if (status === 401 || status === 404) return new BotStop(KEY_REFUSED);
  if (status === 409) return new BotStop(text.toLowerCase().includes('webhook') ? WEBHOOK : ANOTHER_COPY);
  if (method === 'sendMessage' && status < 500 && status !== 429) return new Refused(`${String(status)}: ${forTerminal(text)}`);
  const seconds = isObject(parameters) ? parameters.retry_after : null;
  return new TryAgain(`status ${String(status)}`, typeof seconds === 'number' ? seconds : null);
}

/** Telegram's text, without the secret part of the key. That is the part after the colon. */
function withoutKey(description: unknown, botKey: string): string {
  if (typeof description !== 'string') return 'no details';
  return description.replaceAll(botKey.slice(botKey.indexOf(':') + 1), '[key]');
}

/** So that a text cannot forge or hide a line in the terminal. Replaced and not removed, or two parts of the key could come together. */
function forTerminal(text: string): string {
  return text.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ');
}

/** Without its number, an update could never be confirmed. So the whole list counts as unreadable. */
function readUpdate(update: unknown): Update {
  if (!isObject(update) || !Number.isInteger(update.update_id)) throw new TryAgain(UNREADABLE);
  return { id: update.update_id as number, message: readMessage(update.message) };
}

/** Passes on only who wrote and where. Nothing needs the text yet. */
function readMessage(message: unknown): TelegramMessage | null {
  if (!isObject(message) || !isObject(message.from) || !isObject(message.chat)) return null;
  const { id } = message.from;
  return typeof id === 'number' ? { from: id, isPrivate: message.chat.type === 'private' } : null;
}
