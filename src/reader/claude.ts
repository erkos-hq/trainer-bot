import Anthropic, { APIConnectionError, APIConnectionTimeoutError, APIError } from '@anthropic-ai/sdk';
import { ModelUnavailable, type Model } from './chat.ts';

export const MODELS = { haiku: 'claude-haiku-5-5', sonnet: 'claude-sonnet-5-6' } as const;

const NO_NETWORK = 'Claude could not be reached, or something else answered. Check the internet connection.';

/**
 * Connect to Claude. Without a key it stops at once, because the package would look for another one on the computer.
 * With a badly pasted key it also stops at once, and not only when the first chat is read.
 */
export function createClaude(givenKey: string | undefined, modelName: string, fetch?: typeof globalThis.fetch): Model {
  const apiKey = cleanKey(givenKey);

  // Environment variables could change the address and the log level, so both are set here.
  // They could also put whole chats into traces, so tracing is off here.
  // ANTHROPIC_CUSTOM_HEADERS could replace the key or add another one, so the key is also set as a header.
  // It is a list, because the package compares the names in an object with their capitals.
  const client = new Anthropic({
    apiKey,
    baseURL: 'https://api.anthropic.com',
    timeout: 240_000,
    maxRetries: 4,
    logLevel: 'warn',
    openTelemetry: false,
    defaultHeaders: [['authorization', `Bearer ${apiKey}`], ['x-api-key', null]],
    ...(fetch && { fetch }),
  });

  return async ({ instructions, chat, format }) => {
    let answer: unknown;
    try {
      answer = await client.messages.create({
        model: modelName,
        max_tokens: 8000,
        system: instructions,
        messages: [{ role: 'user', content: chat }],
        output_config: { format: { type: 'json_schema', schema: format } },
      });
    } catch (error) {
      // The new error does not mention the original one. Node would print it, and it can contain the key.
      const message = explain(error, apiKey, modelName);
      if (message !== null) throw new ModelUnavailable(message);
      throw error;
    }

    if (!isMessage(answer)) throw new ModelUnavailable(NO_NETWORK);
    const lastText = answer.content.findLast((block) => block.type === 'text');
    return { stopReason: answer.stop_reason, text: lastText?.text ?? '' };
  };
}

/** The key without the spaces and line breaks around it. The errors are fixed texts, so that they say nothing about the key. */
function cleanKey(givenKey: string | undefined): string {
  const key = givenKey?.trim() ?? '';
  if (key === '') throw new ModelUnavailable('The API key is missing. Put it in ANTHROPIC_API_KEY.');
  // Only visible ASCII, from U+0021 to U+007E.
  if (!/^[!-~]+$/.test(key)) {
    throw new ModelUnavailable('The API key has a character that does not belong there, such as a space, a line break, an accent or an invisible character. Paste it into ANTHROPIC_API_KEY again. If you no longer have it, create a new key in the Claude Console.');
  }
  return key;
}

/** The package does not check this. The login page of a Wi-Fi, for example, comes back as a text. */
function isMessage(answer: unknown): answer is Anthropic.Message {
  return typeof answer === 'object' && answer !== null && 'content' in answer && Array.isArray(answer.content);
}

/** The text for the owner, or null for a mistake in the code. A timeout is also a connection error, and both are also an APIError. */
function explain(error: unknown, apiKey: string, modelName: string): string | null {
  if (error instanceof APIConnectionTimeoutError) return 'Claude took too long to answer. Try again later.';
  if (error instanceof APIConnectionError || error instanceof SyntaxError) return NO_NETWORK;
  return error instanceof APIError ? explainStatus(error as APIError, apiKey, modelName) : null;
}

function explainStatus({ status, errorCode, apiMessage }: APIError, apiKey: string, modelName: string): string {
  if (status === 401 || status === 403) return 'Claude refused the API key. Check it in the Claude Console.';
  if (status === 429 && errorCode === 'enforced_spend_limit_reached') {
    return 'The account has reached its monthly limit. Raise it in the Claude Console, or wait until next month.';
  }
  if (status === 429 || Number(status) >= 500) {
    return 'Claude is overloaded or gets too many requests. Wait a few minutes and try again.';
  }
  const text = typeof apiMessage === 'string' && apiMessage !== '' ? apiMessage.replaceAll(apiKey, '[key]') : 'no details';
  return `Claude refused the request (${String(status)}): ${text}. Check the payment, the limits and the model ${modelName} in the Claude Console. If they are fine, the code has to be fixed.`;
}
