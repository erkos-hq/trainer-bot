export const RESULTS = ['given', 'missed', 'cancelled', 'moved', 'payment', 'nothing', 'not_clear'] as const;
export type Result = (typeof RESULTS)[number];

export interface Message { id: string; at: string; from: string; text: string }
export interface PlannedClass { students: readonly string[]; weekday: string; time: string }
export interface Chat {
  kind: 'group' | 'private';
  now: string;
  trainer: string;
  students: readonly string[];
  plan: readonly PlannedClass[];
  earlierMessages: readonly Message[];
  newMessages: readonly Message[];
}

export interface ChatEvent {
  result: Result;
  person: string | null;
  classAt: string | null;
  cancelledBy: 'trainer' | 'student' | null;
  amount: number | null;
  month: string | null;
  proof: string | null;
  ask: string | null;
}
export interface PrivatePart { text: string; message: string }
export type Reading =
  | { usable: true; events: ChatEvent[]; hide: PrivatePart[] }
  | { usable: false; reason: string };

export interface ModelRequest { instructions: string; chat: string; format: Record<string, unknown> }
export interface ModelReply { stopReason: string | null; text: string }
export type Model = (request: ModelRequest) => Promise<ModelReply>;

/** Claude could not be used at all. The message is for the owner. */
export class ModelUnavailable extends Error {
  override name = 'ModelUnavailable';
}
