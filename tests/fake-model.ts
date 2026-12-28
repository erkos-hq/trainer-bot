import type { Model, ModelReply, ModelRequest } from '../src/reader/chat.ts';

/** Takes the place of Claude in the tests. `requests` lists every request that the model got. */
export function fakeModel(reply: ModelReply | Error | ((request: ModelRequest) => ModelReply)): { model: Model; requests: ModelRequest[] } {
  const requests: ModelRequest[] = [];
  const model: Model = (request) => {
    requests.push(request);
    if (reply instanceof Error) return Promise.reject(reply);
    return Promise.resolve(typeof reply === 'function' ? reply(request) : reply);
  };
  return { model, requests };
}
