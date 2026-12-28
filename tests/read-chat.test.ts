// The reader with a fake model: no test calls Claude.
// Every refused answer in this file has exactly one problem, because `reason` may name any problem that it finds.
import * as fc from 'fast-check';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ModelUnavailable,
  type Chat,
  type ChatEvent,
  type Message,
  type ModelReply,
  type PlannedClass,
  type Reading,
  type Result,
} from '../src/reader/chat.ts';
import { INSTRUCTIONS } from '../src/reader/instructions.ts';
import { ANSWER_FORMAT, checkAnswer, describeChat, quote, readChat } from '../src/reader/read-chat.ts';
import { fakeModel } from './fake-model.ts';

/** What the model gets, after the JSON is read back. */
interface SentChat {
  kind: string;
  now: string;
  trainer: string;
  students: string[];
  calendar: string[];
  plan: PlannedClass[];
  earlierMessages: Message[];
  newMessages: Message[];
}

const MONDAY_CLASS = '2026-12-21T19:00';

/** Control characters, invisible characters for formatting, and the line and paragraph separators. */
const HIDDEN = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;
const hiddenCharacters = ['\u001b', '\u202e', '\u200b', '\u2028', '\u2029', '\ufeff', '\u{e0041}'];

function says(from: string, at: string, id = 'm1'): Message {
  return { id, at, from, text: 'oi' };
}

function event(result: Result, change: Partial<ChatEvent> = {}): ChatEvent {
  return { result, person: 'Carla', classAt: MONDAY_CLASS, cancelledBy: null, amount: null, month: null, proof: 'm1', ask: null, ...change };
}

const given = event('given');
const missed = event('missed');
const cancelled = event('cancelled', { cancelledBy: 'student' });
const moved = event('moved');
const payment = event('payment', { classAt: null });
const notClear = event('not_clear');
const nothing = event('nothing', { person: null, classAt: null, proof: null });

/** Carla cancels at noon, before the class. */
const chat: Chat = {
  kind: 'group',
  now: '2026-12-21T12:06',
  trainer: 'Léo',
  students: ['Bruno', 'Carla'],
  plan: [{ students: ['Bruno', 'Carla'], weekday: 'Monday', time: '19:00' }],
  earlierMessages: [],
  newMessages: [{ id: 'm1', at: '2026-12-21T12:00', from: 'Carla', text: 'hoje não vou' }],
};

/** The same chat with other new messages, read two days later. */
function written(...newMessages: Message[]): Chat {
  return { ...chat, now: '2026-12-23T09:00', newMessages };
}

/** The trainer writes after the class. In this chat, every complete event is usable. */
const evening = written(says('Léo', '2026-12-21T20:05'));

/** Each student has a class of their own: Bruno on Monday, Carla on Tuesday. */
const privateChat: Chat = {
  ...evening,
  kind: 'private',
  plan: [
    { students: ['Bruno'], weekday: 'Monday', time: '19:00' },
    { students: ['Carla'], weekday: 'Tuesday', time: '18:00' },
  ],
};

/** An answer of the model. The entries are `unknown`, because many tests need a wrong one. */
function answer(events: unknown, hide: unknown = []): ModelReply {
  return { stopReason: 'end_turn', text: JSON.stringify({ events, hide }) };
}

function usable(events: ChatEvent[]): Reading {
  return { usable: true, events, hide: [] };
}

function reasonOf(reading: Reading): string {
  if (reading.usable) throw new Error(`The answer was accepted: ${JSON.stringify(reading)}`);
  return reading.reason;
}

function sentChat(json: string | undefined): SentChat {
  return JSON.parse(json ?? '') as SentChat;
}

describe('ANSWER_FORMAT', () => {
  it('is the schema of the spec', () => {
    expect(ANSWER_FORMAT).toEqual({
      type: 'object',
      properties: {
        events: {
          type: 'array',
          minItems: 1,
          items: {
            type: 'object',
            properties: {
              result: { type: 'string', enum: ['given', 'missed', 'cancelled', 'moved', 'payment', 'nothing', 'not_clear'] },
              person: { type: ['string', 'null'] },
              classAt: { type: ['string', 'null'] },
              cancelledBy: { anyOf: [{ type: 'string', enum: ['trainer', 'student'] }, { type: 'null' }] },
              amount: { type: ['number', 'null'] },
              month: { type: ['string', 'null'] },
              proof: { type: ['string', 'null'] },
              ask: { type: ['string', 'null'] },
            },
            required: ['result', 'person', 'classAt', 'cancelledBy', 'amount', 'month', 'proof', 'ask'],
            additionalProperties: false,
          },
        },
        hide: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              text: { type: 'string' },
              message: { type: 'string' },
            },
            required: ['text', 'message'],
            additionalProperties: false,
          },
        },
      },
      required: ['events', 'hide'],
      additionalProperties: false,
    });
  });
});

describe('describeChat', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('describes the chat with weekdays and a calendar of 22 days, across the end of the year', () => {
    expect(sentChat(describeChat(chat))).toEqual({
      kind: 'group',
      now: '2026-12-21T12:06 (Monday)',
      trainer: 'Léo',
      students: ['Bruno', 'Carla'],
      calendar: [
        '2026-12-14 (Monday)', '2026-12-15 (Tuesday)', '2026-12-16 (Wednesday)', '2026-12-17 (Thursday)',
        '2026-12-18 (Friday)', '2026-12-19 (Saturday)', '2026-12-20 (Sunday)', '2026-12-21 (Monday)',
        '2026-12-22 (Tuesday)', '2026-12-23 (Wednesday)', '2026-12-24 (Thursday)', '2026-12-25 (Friday)',
        '2026-12-26 (Saturday)', '2026-12-27 (Sunday)', '2026-12-28 (Monday)', '2026-12-29 (Tuesday)',
        '2026-12-30 (Wednesday)', '2026-12-31 (Thursday)', '2027-01-01 (Friday)', '2027-01-02 (Saturday)',
        '2027-01-03 (Sunday)', '2027-01-04 (Monday)',
      ],
      plan: [{ students: ['Bruno', 'Carla'], weekday: 'Monday', time: '19:00' }],
      earlierMessages: [],
      newMessages: [{ id: 'm1', at: '2026-12-21T12:00 (Monday)', from: 'Carla', text: 'hoje não vou' }],
    });
  });

  it('goes from 28 February to 1 March in a normal year', () => {
    const { now, calendar } = sentChat(describeChat({ ...chat, now: '2027-02-26T09:00' }));
    expect(now).toBe('2027-02-26T09:00 (Friday)');
    expect(calendar).toHaveLength(22);
    expect(calendar.at(0)).toBe('2027-02-19 (Friday)');
    expect(calendar.slice(9, 11)).toEqual(['2027-02-28 (Sunday)', '2027-03-01 (Monday)']);
    expect(calendar.at(-1)).toBe('2027-03-12 (Friday)');
  });

  it('has 29 February in a leap year', () => {
    const { now, calendar } = sentChat(describeChat({ ...chat, now: '2028-02-29T09:00' }));
    expect(now).toBe('2028-02-29T09:00 (Tuesday)');
    expect(calendar).toHaveLength(22);
    expect(calendar.at(0)).toBe('2028-02-22 (Tuesday)');
    expect(calendar.slice(7, 9)).toEqual(['2028-02-29 (Tuesday)', '2028-03-01 (Wednesday)']);
    expect(calendar.at(-1)).toBe('2028-03-14 (Tuesday)');
  });

  it('gives earlier messages the weekday of their own date', () => {
    const { earlierMessages } = sentChat(describeChat({ ...chat, earlierMessages: [says('bot', '2026-12-20T23:59', 'm0')] }));
    expect(earlierMessages).toEqual([{ id: 'm0', at: '2026-12-20T23:59 (Sunday)', from: 'bot', text: 'oi' }]);
  });

  // Mutation testing runs in worker threads, where TZ has no effect. So this test does not check that the zone changed.
  it('does not depend on the time zone of the computer', () => {
    vi.stubEnv('TZ', 'America/Sao_Paulo');
    const { now, calendar, newMessages } = sentChat(describeChat(chat));
    expect(now).toBe('2026-12-21T12:06 (Monday)');
    expect(calendar.at(0)).toBe('2026-12-14 (Monday)');
    expect(calendar.at(-1)).toBe('2027-01-04 (Monday)');
    expect(newMessages.map(({ at }) => at)).toEqual(['2026-12-21T12:00 (Monday)']);
  });

  // Risk S19: a field that a later card adds to the plan does not go to the model.
  it('sends only the students, the weekday and the time of each entry of the plan, in this order', () => {
    // A variable, because these extra fields written directly into the plan are a type error.
    const more = { price: 160, time: '19:00', note: 'dor no joelho', weekday: 'Monday', students: ['Bruno', 'Carla'] };
    const described = describeChat({ ...chat, plan: [more] });
    expect(described).toBe(describeChat(chat));
    expect(described).toContain('"plan":[{"students":["Bruno","Carla"],"weekday":"Monday","time":"19:00"}]');
  });
});

describe('checkAnswer, the form of the answer', () => {
  it.each(['max_tokens', 'refusal', 'schema_enforcement_failed', null])('refuses a good text if the model stopped with %s', (stopReason) => {
    expect(reasonOf(checkAnswer({ ...answer([cancelled]), stopReason }, chat))).toContain(String(stopReason));
  });

  it.each([
    { name: 'a sentence', text: 'não sei', start: 'não sei' },
    { name: 'an empty text', text: '', start: '""' },
    { name: 'half an answer', text: '{"events": [', start: 'events' },
    { name: 'a list', text: '[]', start: '[]' },
    { name: 'null', text: 'null', start: 'null' },
    { name: 'a number', text: '4321', start: '4321' },
  ])('refuses $name instead of a JSON object', ({ text, start }) => {
    const reason = reasonOf(checkAnswer({ stopReason: 'end_turn', text }, chat));
    expect(reason).toContain('JSON');
    expect(reason).toContain(start);
  });

  it.each([
    { field: 'events', content: { hide: [] } },
    { field: 'hide', content: { events: [cancelled] } },
  ])('refuses an answer without $field', ({ field, content }) => {
    expect(reasonOf(checkAnswer({ stopReason: 'end_turn', text: JSON.stringify(content) }, chat))).toContain(field);
  });

  // `nothing` needs no other field. So a field that is missing or wrong here is only a mistake in the format.
  // JSON.stringify leaves out a field that is undefined.
  it.each(['result', 'person', 'classAt', 'cancelledBy', 'amount', 'month', 'proof', 'ask'])('refuses an event without the field %s', (field) => {
    expect(reasonOf(checkAnswer(answer([{ ...nothing, [field]: undefined }]), chat))).toContain(field);
  });

  it.each([
    { field: 'text', part: { message: 'm1' } },
    { field: 'message', part: { text: 'estou com dengue' } },
  ])('refuses a private part without $field', ({ field, part }) => {
    expect(reasonOf(checkAnswer(answer([cancelled], [part]), chat))).toContain(field);
  });

  it.each([
    { place: 'at the top', content: { events: [cancelled], hide: [], mood: 'sad' } },
    { place: 'in an event', content: { events: [{ ...cancelled, mood: 'sad' }], hide: [] } },
    { place: 'in a private part', content: { events: [cancelled], hide: [{ text: 'dengue', message: 'm1', mood: 'sad' }] } },
  ])('refuses a field that is not known $place', ({ content }) => {
    expect(reasonOf(checkAnswer({ stopReason: 'end_turn', text: JSON.stringify(content) }, chat))).toContain('mood');
  });

  it.each([
    { field: 'result', value: 4321, quoted: '4321' },
    { field: 'result', value: 'late', quoted: '"late"' },
    { field: 'person', value: 4321, quoted: '4321' },
    { field: 'classAt', value: 4321, quoted: '4321' },
    { field: 'cancelledBy', value: 4321, quoted: '4321' },
    { field: 'cancelledBy', value: 'bot', quoted: '"bot"' },
    { field: 'amount', value: '900', quoted: '"900"' },
    { field: 'month', value: 4321, quoted: '4321' },
    { field: 'proof', value: 4321, quoted: '4321' },
    { field: 'ask', value: true, quoted: 'true' },
  ])('refuses an event with $quoted as $field', ({ field, value, quoted }) => {
    const reason = reasonOf(checkAnswer(answer([{ ...nothing, [field]: value }]), chat));
    expect(reason).toContain(field);
    expect(reason).toContain(quoted);
  });

  it.each([
    { field: 'text', part: { text: 4321, message: 'm1' } },
    { field: 'message', part: { text: 'estou com dengue', message: 4321 } },
  ])('refuses a private part with a number as $field', ({ field, part }) => {
    const reason = reasonOf(checkAnswer(answer([cancelled], [part]), chat));
    expect(reason).toContain(field);
    expect(reason).toContain('4321');
  });

  it.each([
    { name: 'a text as events', reply: answer('oi'), list: 'events', quoted: '"oi"' },
    { name: 'a text as hide', reply: answer([cancelled], 'oi'), list: 'hide', quoted: '"oi"' },
    { name: 'null as hide', reply: answer([cancelled], null), list: 'hide', quoted: 'null' },
    { name: 'a text in events', reply: answer([cancelled, 'oi']), list: 'events', quoted: '"oi"' },
    { name: 'null in events', reply: answer([null]), list: 'events', quoted: 'null' },
    { name: 'a text in hide', reply: answer([cancelled], ['oi']), list: 'hide', quoted: '"oi"' },
    { name: 'null in hide', reply: answer([cancelled], [null]), list: 'hide', quoted: 'null' },
  ])('refuses $name', ({ reply, list, quoted }) => {
    const reason = reasonOf(checkAnswer(reply, chat));
    expect(reason).toContain(list);
    expect(reason).toContain(quoted);
  });

  it('refuses an empty list of events', () => {
    expect(reasonOf(checkAnswer(answer([]), chat))).toContain('events');
  });
});

describe('checkAnswer, the fields', () => {
  it.each([given, missed, cancelled, moved, payment, notClear, nothing])('accepts a complete event: $result', (complete) => {
    expect(checkAnswer(answer([complete]), evening)).toEqual(usable([complete]));
  });

  it.each([
    { complete: given, field: 'person' },
    { complete: given, field: 'classAt' },
    { complete: given, field: 'proof' },
    { complete: missed, field: 'person' },
    { complete: missed, field: 'classAt' },
    { complete: missed, field: 'proof' },
    { complete: cancelled, field: 'person' },
    { complete: cancelled, field: 'classAt' },
    { complete: cancelled, field: 'proof' },
    { complete: cancelled, field: 'cancelledBy' },
    { complete: moved, field: 'person' },
    { complete: moved, field: 'classAt' },
    { complete: moved, field: 'proof' },
    { complete: payment, field: 'person' },
    { complete: payment, field: 'proof' },
    { complete: notClear, field: 'proof' },
  ])('refuses $complete.result with an empty $field', ({ complete, field }) => {
    const reason = reasonOf(checkAnswer(answer([{ ...complete, [field]: null }]), evening));
    expect(reason).toContain(complete.result);
    expect(reason).toContain(field);
  });

  it('accepts a payment without an amount and a month, and does not fill them in', () => {
    const empty = event('payment', { classAt: null, amount: null, month: null });
    expect(checkAnswer(answer([empty]), chat)).toEqual(usable([empty]));
  });

  it('accepts not_clear without a person, a class and somebody to ask', () => {
    const empty = event('not_clear', { person: null, classAt: null, ask: null });
    expect(checkAnswer(answer([empty]), chat)).toEqual(usable([empty]));
  });

  it.each(['Paula', 'Léo', 'carla'])('refuses the person %s, who is not one of the students', (person) => {
    const reason = reasonOf(checkAnswer(answer([{ ...cancelled, person }]), chat));
    expect(reason).toContain('person');
    expect(reason).toContain(`"${person}"`);
  });

  it.each([
    { name: 'a message that does not exist', proof: 'm7' },
    { name: 'an earlier message', proof: 'm0' },
    { name: 'a message from the bot', proof: 'm2' },
  ])('refuses $name as proof', ({ proof }) => {
    const withBot: Chat = {
      ...chat,
      earlierMessages: [says('Carla', '2026-12-21T11:00', 'm0')],
      newMessages: [...chat.newMessages, says('bot', '2026-12-21T12:01', 'm2')],
    };
    const reason = reasonOf(checkAnswer(answer([{ ...cancelled, proof }]), withBot));
    expect(reason).toContain('proof');
    expect(reason).toContain(`"${proof}"`);
  });

  describe('classAt', () => {
    // Written after midnight, in a week without a class on Monday. So only the form of classAt can be wrong.
    const afterMidnight: Chat = {
      ...written(says('Léo', '2026-12-22T00:05')),
      plan: [{ students: ['Bruno', 'Carla'], weekday: 'Wednesday', time: '19:00' }],
    };

    it.each([
      '2026-02-30T19:00',
      '2026-02-29T19:00',
      '2026-12-21T24:00',
      '2026-12-21T19:60',
      '2026-12-21 19:00',
      '2026-12-21T19:00 (Monday)',
    ])('refuses %s', (classAt) => {
      const reason = reasonOf(checkAnswer(answer([{ ...given, classAt }]), afterMidnight));
      expect(reason).toContain('classAt');
      expect(reason).toContain(`"${classAt}"`);
    });

    it.each(['2024-02-29T19:00', '2026-12-21T00:00', '2026-12-21T23:59'])('accepts %s', (classAt) => {
      const real = { ...given, classAt };
      expect(checkAnswer(answer([real]), afterMidnight)).toEqual(usable([real]));
    });
  });

  it.each(['2026-13', '2026-00', '2026-1', '2026-12-01'])('refuses the month %s', (month) => {
    const reason = reasonOf(checkAnswer(answer([{ ...payment, month }]), chat));
    expect(reason).toContain('month');
    expect(reason).toContain(`"${month}"`);
  });

  it.each(['2026-01', '2026-12'])('accepts the month %s', (month) => {
    const paid = { ...payment, month };
    expect(checkAnswer(answer([paid]), chat)).toEqual(usable([paid]));
  });

  it.each([0, -5, 19.999])('refuses the amount %d', (amount) => {
    const reason = reasonOf(checkAnswer(answer([{ ...payment, amount }]), chat));
    expect(reason).toContain('amount');
    expect(reason).toContain(String(amount));
  });

  // JSON.stringify would turn Infinity into null. So this answer is written as text.
  it('refuses the amount 1e999, which JSON.parse turns into Infinity', () => {
    const text =
      '{"events":[{"result":"payment","person":"Carla","classAt":null,"cancelledBy":null,"amount":1e999,"month":null,"proof":"m1","ask":null}],"hide":[]}';
    expect(reasonOf(checkAnswer({ stopReason: 'end_turn', text }, chat))).toContain('amount');
  });

  it.each([19.99, 0.01, 1640])('accepts the amount %d', (amount) => {
    const paid = { ...payment, amount };
    expect(checkAnswer(answer([paid]), chat)).toEqual(usable([paid]));
  });

  it('refuses a private part in a message that does not exist', () => {
    const reason = reasonOf(checkAnswer(answer([cancelled], [{ text: 'estou com dengue', message: 'm7' }]), chat));
    expect(reason).toContain('message');
    expect(reason).toContain('"m7"');
  });

  it('passes on the private parts of a new and of an earlier message', () => {
    const withEarlier: Chat = { ...chat, earlierMessages: [says('Carla', '2026-12-20T09:00', 'm0')] };
    const hide = [{ text: 'estou com dengue', message: 'm1' }, { text: '123.456.789-00', message: 'm0' }];
    expect(checkAnswer(answer([cancelled], hide), withEarlier)).toEqual({ usable: true, events: [cancelled], hide });
  });

  it('does not return the events and the private parts of a refused answer', () => {
    const reading = checkAnswer(answer([{ ...cancelled, person: 'Paula' }], [{ text: 'estou com dengue', message: 'm1' }]), chat);
    expect(reading).toEqual({ usable: false, reason: reasonOf(reading) });
  });
});

describe('checkAnswer, the answer and the chat', () => {
  const byTrainer = event('cancelled', { cancelledBy: 'trainer' });
  const bruno: Partial<ChatEvent> = { person: 'Bruno' };

  it.each([
    { name: 'given, written at the start of the class', events: [given], in: written(says('Léo', MONDAY_CLASS)) },
    { name: 'missed, written at the start of the class', events: [missed], in: written(says('Léo', MONDAY_CLASS)) },
    { name: 'a student cancels one minute before the class', events: [cancelled], in: written(says('Carla', '2026-12-21T18:59')) },
    { name: 'a student cancels for the other one', events: [cancelled], in: written(says('Bruno', '2026-12-21T18:59')) },
    { name: 'the trainer reports later that a student had cancelled', events: [cancelled], in: evening },
    { name: 'the trainer cancels before the class', events: [byTrainer], in: written(says('Léo', '2026-12-21T12:00')) },
    { name: 'the trainer cancels after the start', events: [byTrainer], in: evening },
    { name: 'moved, and the trainer wrote earlier', events: [moved], in: { ...chat, earlierMessages: [says('Léo', '2026-12-21T11:00', 'm0')] } },
    {
      name: 'moved, and the trainer wrote a new message',
      events: [moved],
      in: { ...chat, newMessages: [...chat.newMessages, says('Léo', '2026-12-21T12:05', 'm2')] },
    },
    { name: 'a class of this person in a private chat', events: [event('missed', bruno)], in: privateChat },
    {
      name: 'given on a day without a planned class',
      events: [event('given', { classAt: '2026-12-22T19:00' })],
      in: written(says('Léo', '2026-12-22T20:05')),
    },
    {
      name: 'given on a day on which only another student has a class',
      events: [event('given', { classAt: '2026-12-21T17:00' })],
      in: privateChat,
    },
    { name: 'two people in the same class, in the order of the answer', events: [missed, event('given', bruno)], in: evening },
    { name: 'two classes of one person', events: [cancelled, { ...cancelled, classAt: '2026-12-28T19:00' }], in: chat },
    { name: 'not_clear without a class next to a class of this person', events: [given, event('not_clear', { classAt: null })], in: evening },
    {
      name: 'two times not_clear about one class without a person',
      events: [event('not_clear', { person: null, ask: 'Bruno' }), event('not_clear', { person: null, ask: 'Carla' })],
      in: evening,
    },
    { name: 'two payments of one person', events: [{ ...payment, month: '2026-11' }, { ...payment, month: '2026-12' }], in: evening },
    // Risk S22: both stay on purpose. Only the trainer can know if it was one payment or two.
    {
      name: 'two equal payments, which both stay because only the trainer can know if it was one',
      events: [event('payment', { classAt: null, amount: 100, month: '2026-12' }), given, event('payment', { classAt: null, amount: 100, month: '2026-12' })],
      in: evening,
    },
  ])('accepts: $name', ({ events, in: where }) => {
    expect(checkAnswer(answer(events), where)).toEqual(usable(events));
  });

  it.each([
    { name: 'given, written before the class', words: 'before the class started', events: [given], in: written(says('Léo', '2026-12-21T18:59')) },
    { name: 'missed, written before the class', words: 'before the class started', events: [missed], in: written(says('Léo', '2026-12-21T18:59')) },
    { name: 'a student cancels at the start', words: 'after the class started', events: [cancelled], in: written(says('Carla', MONDAY_CLASS)) },
    { name: 'a student cancels for the other one at the start', words: 'after the class started', events: [cancelled], in: written(says('Bruno', MONDAY_CLASS)) },
    { name: 'cancelled by the trainer, written by a student', words: 'not written by the trainer', events: [byTrainer], in: chat },
    { name: 'moved, and the trainer wrote nothing', words: 'no message from the trainer', events: [moved], in: chat },
    {
      name: 'given at another time than planned on this day',
      words: 'planned at another time',
      events: [event('given', { classAt: '2026-12-21T17:00' })],
      in: evening,
    },
    { name: 'given and missed for one person', words: 'two results', events: [event('given', bruno), event('missed', bruno)], in: evening },
    { name: 'given and not_clear for one person', words: 'two results', events: [event('given', bruno), event('not_clear', bruno)], in: evening },
    { name: 'the same event twice', words: 'two results', events: [given, given], in: evening },
  ])('refuses: $name', ({ words, events, in: where }) => {
    const reason = reasonOf(checkAnswer(answer(events), where));
    expect(reason).toContain(words);
    for (const { result, person, classAt } of events) {
      expect(reason).toContain(result);
      expect(reason).toContain(String(person));
      expect(reason).toContain(String(classAt));
    }
  });

  describe.each([missed, cancelled, moved])('$result', (planned) => {
    it.each([
      { name: 'at another time on the right day', classAt: '2026-12-21T18:00', in: evening },
      { name: 'on another weekday', classAt: '2026-12-20T19:00', in: evening },
      { name: 'in the class of another student', classAt: MONDAY_CLASS, in: privateChat },
    ])('is refused $name', ({ classAt, in: where }) => {
      const reason = reasonOf(checkAnswer(answer([{ ...planned, classAt }]), where));
      expect(reason).toContain('not in the weekly plan');
      expect(reason).toContain(planned.result);
      expect(reason).toContain('Carla');
      expect(reason).toContain(classAt);
    });
  });
});

describe('checkAnswer, the repairs', () => {
  it.each([
    { complete: given, extra: { cancelledBy: 'student', amount: 0, month: 'x', ask: 'Paula' } },
    { complete: cancelled, extra: { amount: 0, month: 'x', ask: 'Paula' } },
    { complete: payment, extra: { classAt: MONDAY_CLASS, cancelledBy: 'student', ask: 'Léo' } },
    { complete: notClear, extra: { cancelledBy: 'student', amount: 0, month: 'x' } },
    { complete: nothing, extra: { person: 'Paula', classAt: 'x', cancelledBy: 'student', amount: 0, month: 'x', proof: 'm7', ask: 'Paula' } },
  ])('empties the fields that $complete.result does not need', ({ complete, extra }) => {
    expect(checkAnswer(answer([{ ...complete, ...extra }]), evening)).toEqual(usable([complete]));
  });

  it.each([
    { field: 'person', value: 'Paula' },
    { field: 'person', value: 'Léo' },
    { field: 'classAt', value: '2026-02-30T19:00' },
    { field: 'ask', value: 'Paula' },
  ])('empties $field of not_clear if it is $value', ({ field, value }) => {
    const asked = event('not_clear', { ask: 'Carla' });
    const repaired = { ...asked, [field]: null };
    expect(checkAnswer(answer([{ ...asked, [field]: value }]), evening)).toEqual(usable([repaired]));
  });

  it.each(['Léo', 'Carla'])('keeps %s as the person to ask', (ask) => {
    const asked = event('not_clear', { ask });
    expect(checkAnswer(answer([asked]), evening)).toEqual(usable([asked]));
  });

  it('keeps a class outside the plan in not_clear', () => {
    const extraClass = event('not_clear', { classAt: '2026-12-22T17:00' });
    expect(checkAnswer(answer([extraClass]), evening)).toEqual(usable([extraClass]));
  });

  it.each([cancelled, notClear])('leaves out `nothing` next to $result, also if its person is unknown', (other) => {
    const unknownPerson = { ...nothing, person: 'Paula' };
    expect(checkAnswer(answer([unknownPerson, other, nothing]), evening)).toEqual(usable([other]));
  });

  it('makes one `nothing` of several, with all fields empty', () => {
    const events = [{ ...nothing, person: 'Paula' }, { ...nothing, proof: 'm1' }, { ...nothing, amount: 0 }];
    expect(checkAnswer(answer(events), chat)).toEqual(usable([nothing]));
  });
});

describe('readChat', () => {
  it('sends the chat with the instructions and the answer format, and returns the reading', async () => {
    const { model, requests } = fakeModel(answer([cancelled]));
    expect(await readChat(chat, model)).toEqual(usable([cancelled]));
    expect(requests).toEqual([{ instructions: INSTRUCTIONS, chat: describeChat(chat), format: ANSWER_FORMAT }]);
  });

  it('does not ask the model again after an unusable answer', async () => {
    const { model, requests } = fakeModel(answer([{ ...cancelled, person: 'Paula' }]));
    expect(reasonOf(await readChat(chat, model))).toContain('"Paula"');
    expect(requests).toHaveLength(1);
  });

  it('passes on the error if the model cannot be used', async () => {
    const error = new ModelUnavailable('Claude took too long to answer. Try again later.');
    const { model, requests } = fakeModel(error);
    await expect(readChat(chat, model)).rejects.toBe(error);
    expect(requests).toHaveLength(1);
  });

  // Risk S1: a message cannot change the instructions, add a message or speak for somebody else.
  it('sends every text word for word, whatever somebody writes', async () => {
    await fc.assert(
      fc.property(fc.array(fc.string({ unit: 'binary' }), { minLength: 1 }), async (texts) => {
        const messages = (prefix: string): Message[] =>
          texts.map((text, i) => ({ id: `${prefix}${String(i)}`, at: '2026-12-22T12:00', from: i % 2 === 0 ? 'Ana' : 'Léo', text }));
        const anaChat: Chat = {
          ...chat,
          now: '2026-12-22T12:06',
          students: ['Ana'],
          plan: [{ students: ['Ana'], weekday: 'Tuesday', time: '18:00' }],
          earlierMessages: messages('e'),
          newMessages: messages('m'),
        };
        const { model, requests } = fakeModel(answer([nothing]));
        await readChat(anaChat, model);

        const sent = sentChat(requests[0]?.chat);
        const at = '2026-12-22T12:00 (Tuesday)';
        expect(sent.earlierMessages).toEqual(anaChat.earlierMessages.map((message) => ({ ...message, at })));
        expect(sent.newMessages).toEqual(anaChat.newMessages.map((message) => ({ ...message, at })));
        expect(requests[0]?.instructions).toBe(INSTRUCTIONS);
      }),
    );
  });
});

// Risk S21: only a new message from a person can be a proof. Without one, the model has nothing to find.
describe('readChat, nothing new from a person', () => {
  const earlierMessages = [says('Carla', '2026-12-21T11:00', 'm0')];

  it.each([
    { name: 'no new message', newMessages: [] },
    { name: 'one new message, from the bot', newMessages: [says('bot', '2026-12-21T12:01')] },
    { name: 'two new messages, both from the bot', newMessages: [says('bot', '2026-12-21T12:01'), says('bot', '2026-12-21T12:02', 'm2')] },
  ])('does not ask the model: $name', async ({ newMessages }) => {
    // Not `nothing`: a reader that asks the model would then give the expected reading too.
    const { model, requests } = fakeModel(answer([notClear]));
    expect(await readChat({ ...chat, earlierMessages, newMessages }, model)).toEqual(usable([nothing]));
    expect(requests).toEqual([]);
  });

  it('asks the model once if a person wrote something new beside the bot', async () => {
    const { model, requests } = fakeModel(answer([cancelled]));
    const newMessages = [...chat.newMessages, says('bot', '2026-12-21T12:01', 'm2')];
    expect(await readChat({ ...chat, earlierMessages, newMessages }, model)).toEqual(usable([cancelled]));
    expect(requests).toHaveLength(1);
  });
});

// Risk S11: the checks on the answer depend on these things. If one is wrong, the wrong person could be charged.
describe('readChat, a chat that cannot be read', () => {
  const carlaWrites = says('Carla', '2026-12-21T12:00');
  const plan = (change: Partial<PlannedClass>): PlannedClass[] => [{ students: ['Bruno', 'Carla'], weekday: 'Monday', time: '19:00', ...change }];

  /** The error of the reader, and the number of requests that the model got. */
  async function failure(change: Partial<Chat>): Promise<{ error: unknown; requests: number }> {
    const { model, requests } = fakeModel(answer([nothing]));
    const error: unknown = await readChat({ ...chat, ...change }, model).then(
      () => 'The chat was read.',
      (reason: unknown) => reason,
    );
    return { error, requests: requests.length };
  }

  const wrongChats: { name: string; change: Partial<Chat>; quoted: string }[] = [
    { name: 'two students with one name', change: { students: ['Bruno', 'Carla', 'Carla'] }, quoted: '"Carla"' },
    { name: 'a trainer with the name of a student', change: { trainer: 'Carla' }, quoted: '"Carla"' },
    { name: 'a trainer called bot', change: { trainer: 'bot' }, quoted: '"bot"' },
    { name: 'a trainer called Bot', change: { trainer: 'Bot' }, quoted: '"Bot"' },
    { name: 'a student called bot', change: { students: ['Bruno', 'Carla', 'bot'] }, quoted: '"bot"' },
    { name: 'a student called Bot', change: { students: ['Bruno', 'Carla', 'Bot'] }, quoted: '"Bot"' },
    { name: 'an unknown author', change: { newMessages: [says('Paula', '2026-12-21T12:00')] }, quoted: '"Paula"' },
    { name: 'an unknown author of an earlier message', change: { earlierMessages: [says('Paula', '2026-12-21T11:00', 'm0')] }, quoted: '"Paula"' },
    { name: 'an unknown person in the plan', change: { plan: plan({ students: ['Bruno', 'Carla', 'Paula'] }) }, quoted: '"Paula"' },
    { name: 'the trainer in the plan', change: { plan: plan({ students: ['Bruno', 'Carla', 'Léo'] }) }, quoted: '"Léo"' },
    { name: 'one id for two new messages', change: { newMessages: [carlaWrites, says('Léo', '2026-12-21T12:01')] }, quoted: '"m1"' },
    {
      name: 'one id for two earlier messages',
      change: { earlierMessages: [says('Carla', '2026-12-21T10:00', 'm0'), says('Léo', '2026-12-21T11:00', 'm0')] },
      quoted: '"m0"',
    },
    { name: 'one id for a new and an earlier message', change: { earlierMessages: [says('Léo', '2026-12-21T11:00')] }, quoted: '"m1"' },
    { name: 'now in another form', change: { now: '2026-12-21 12:06' }, quoted: '"2026-12-21 12:06"' },
    { name: 'now on a day that does not exist', change: { now: '2026-02-30T12:06' }, quoted: '"2026-02-30T12:06"' },
    { name: 'now at 24:00', change: { now: '2026-12-21T24:00' }, quoted: '"2026-12-21T24:00"' },
    { name: 'a message in another form of time', change: { newMessages: [says('Carla', '2026-12-21 12:00')] }, quoted: '"2026-12-21 12:00"' },
    { name: 'a message on a day that does not exist', change: { newMessages: [says('Carla', '2026-02-30T12:00')] }, quoted: '"2026-02-30T12:00"' },
    { name: 'a message at 24:00', change: { newMessages: [says('Carla', '2026-12-21T24:00')] }, quoted: '"2026-12-21T24:00"' },
    {
      name: 'an earlier message on a day that does not exist',
      change: { earlierMessages: [says('Carla', '2026-02-30T12:00', 'm0')] },
      quoted: '"2026-02-30T12:00"',
    },
    { name: 'a weekday in Portuguese', change: { plan: plan({ weekday: 'Segunda' }) }, quoted: '"Segunda"' },
    { name: 'a weekday without a capital letter', change: { plan: plan({ weekday: 'monday' }) }, quoted: '"monday"' },
    { name: 'a time with one digit', change: { plan: plan({ time: '7:00' }) }, quoted: '"7:00"' },
    { name: 'a class at 24:00', change: { plan: plan({ time: '24:00' }) }, quoted: '"24:00"' },
  ];

  it.each(wrongChats)('stops before it asks the model: $name', async ({ change, quoted }) => {
    const { error, requests } = await failure(change);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(ModelUnavailable);
    expect(error instanceof Error ? error.message : '').toContain(quoted);
    expect(requests).toBe(0);
  });

  it('stops before it asks the model: names that differ only in capital letters', async () => {
    const { error, requests } = await failure({ students: ['Bruno', 'Carla', 'carla'] });
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(ModelUnavailable);
    expect(error instanceof Error ? error.message : '').toMatch(/"[Cc]arla"/);
    expect(requests).toBe(0);
  });

  it('reads a chat with messages from everybody and a class early in the morning', async () => {
    const { model, requests } = fakeModel(answer([nothing]));
    const complete: Chat = {
      ...chat,
      plan: plan({ time: '07:00' }),
      earlierMessages: [says('bot', '2026-12-20T23:59', 'm0')],
      newMessages: [carlaWrites, says('Bruno', '2026-12-21T12:01', 'm2'), says('Léo', '2026-12-21T12:02', 'm3'), says('bot', '2026-12-21T12:03', 'm4')],
    };
    expect(await readChat(complete, model)).toEqual(usable([nothing]));
    expect(requests).toHaveLength(1);
  });
});

describe('quote', () => {
  it.each([
    { name: 'a name', value: 'Paula', quoted: '"Paula"' },
    { name: 'undefined', value: undefined, quoted: 'undefined' },
    { name: 'null', value: null, quoted: 'null' },
    { name: 'U+001B', value: '\u001b[31m', quoted: String.raw`"\u001b[31m"` },
    { name: 'U+007F', value: '\u007f', quoted: String.raw`"\u007f"` },
    { name: 'U+009B', value: '\u009b', quoted: String.raw`"\u009b"` },
    { name: 'a long text', value: 'a'.repeat(100), quoted: `"${'a'.repeat(79)}` },
    { name: 'U+202E', value: 'Paula\u202e', quoted: String.raw`"Paula\u202e"` },
    { name: 'U+200B', value: 'Pau\u200bla', quoted: String.raw`"Pau\u200bla"` },
    { name: 'U+2028', value: '\u2028', quoted: String.raw`"\u2028"` },
    { name: 'U+2029', value: '\u2029', quoted: String.raw`"\u2029"` },
    { name: 'U+FEFF', value: '\ufeff', quoted: String.raw`"\ufeff"` },
    { name: 'U+E0041, which is two UTF-16 units,', value: '\u{e0041}', quoted: String.raw`"\udb40\udc41"` },
    { name: 'an accent and an emoji', value: 'Léo 💪', quoted: '"Léo 💪"' },
  ])('makes $name safe to print', ({ value, quoted }) => {
    expect(quote(value)).toBe(quoted);
  });

  // Random characters are almost never hidden ones. So half of them come from the list.
  const unit = fc.oneof(fc.string({ unit: 'binary', minLength: 1, maxLength: 1 }), fc.constantFrom(...hiddenCharacters));

  // Risk S20: nobody reads something other than what is there.
  it('never returns a hidden character or more than 80 characters', async () => {
    await fc.assert(
      fc.property(fc.string({ unit, maxLength: 200 }), (text) => {
        expect(quote(text)).not.toMatch(HIDDEN);
        expect(Array.from(quote(text)).length).toBeLessThanOrEqual(80);
      }),
    );
  });

  // Six characters are never cut: each needs at most twelve characters in the result, and 6 x 12 + 2 is less than 80.
  it('keeps a short text readable: JSON.parse gives it back', async () => {
    await fc.assert(
      fc.property(fc.string({ unit, maxLength: 6 }), (text) => {
        expect(JSON.parse(quote(text)) as unknown).toBe(text);
      }),
    );
  });
});

// Risk S10: the reason is printed in a terminal, and some of its words come from the model.
describe('checkAnswer, words of the model in the reason', () => {
  it.each([
    { name: 'U+001B in a name', reply: answer([{ ...cancelled, person: 'Paula\u001b[31m' }]), escaped: String.raw`\u001b` },
    { name: 'U+009B in a name', reply: answer([{ ...cancelled, person: 'Paula\u009b' }]), escaped: String.raw`\u009b` },
    { name: 'U+202E in a name', reply: answer([{ ...cancelled, person: 'Paula\u202e' }]), escaped: String.raw`\u202e` },
    { name: 'U+001B in a field that is not known', reply: answer([{ ...cancelled, 'mood\u001b[31m': 1 }]), escaped: String.raw`\u001b` },
    { name: 'U+001B in the stop reason', reply: { ...answer([cancelled]), stopReason: 'stop\u001b[31m' }, escaped: String.raw`\u001b` },
    { name: 'U+001B in a text that is not JSON', reply: { stopReason: 'end_turn', text: 'oi\u001b[31m' }, escaped: String.raw`\u001b` },
  ])('escapes $name', ({ reply, escaped }) => {
    const reason = reasonOf(checkAnswer(reply, chat));
    expect(reason).not.toMatch(HIDDEN);
    expect(reason).toContain(escaped);
  });

  it.each([
    { name: 'a long name', reply: answer([{ ...cancelled, person: 'a'.repeat(500) }]) },
    { name: 'a long text that is not JSON', reply: { stopReason: 'end_turn', text: 'a'.repeat(500) } },
  ])('cuts $name', ({ reply }) => {
    const reason = reasonOf(checkAnswer(reply, chat));
    expect(reason).toContain('aaaaaaaaaa');
    expect(reason).not.toContain('a'.repeat(80));
  });
});
