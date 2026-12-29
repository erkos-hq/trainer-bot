/** One request that the code wanted to send. */
export interface SentRequest {
  url: string;
  method: string;
  redirect: string;
  headers: Headers;
  body: string;
  signal: AbortSignal;
}

/** Takes the place of the network in the tests. `requests` lists every request, also each new try. */
export function fakeFetch(answer: (sent: SentRequest) => Response | Promise<Response>): { fetch: typeof globalThis.fetch; requests: SentRequest[] } {
  const requests: SentRequest[] = [];
  const fetch: typeof globalThis.fetch = async (input, init) => {
    const sent: SentRequest = {
      url: input instanceof Request ? input.url : String(input),
      method: init?.method ?? 'GET',
      redirect: init?.redirect ?? 'follow',
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? init.body : '',
      signal: init?.signal ?? new AbortController().signal,
    };
    requests.push(sent);
    return await answer(sent);
  };
  return { fetch, requests };
}

/** Claude's answer when all is well, with one text block. */
export function goodAnswer(text: string): Response {
  return Response.json({
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'claude-haiku-5-5',
    stop_reason: 'end_turn',
    stop_sequence: null,
    content: [{ type: 'text', text }],
    usage: { input_tokens: 1, output_tokens: 1 },
  });
}

/** Claude's answer when something is wrong. The header stops the package from sending the request again. */
export function errorAnswer(status: number, message: string, code?: string): Response {
  const details = code === undefined ? {} : { details: { error_code: code } };
  return Response.json(
    { type: 'error', error: { type: 'rate_limit_error', message, ...details }, request_id: 'req_1' },
    { status, headers: { 'x-should-retry': 'false' } },
  );
}
