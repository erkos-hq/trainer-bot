import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INSTRUCTIONS, INSTRUCTIONS_VERSION } from '../src/reader/instructions.ts';

// The texts in backticks of the table "Examples to test first" in the brief. Card #25 measures the model with chats
// from this table, so the model must not see them in the instructions. Short words such as "pode" are not collected.
function forbiddenTexts(): string[] {
  const lines = readFileSync(new URL('../docs/brief.md', import.meta.url), 'utf8').split('\n');
  const heading = lines.findIndex((line) => line.trimEnd() === '## Examples to test first');
  if (heading === -1) return [];
  const rest = lines.slice(heading + 1);
  const next = rest.findIndex((line) => line.startsWith('## '));
  return rest
    .slice(0, next === -1 ? rest.length : next)
    .filter((line) => line.startsWith('|'))
    .flatMap((line) => [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? ''))
    .filter((text) => text.length > 12);
}

// A word that is also the start of a longer word of the list. The longer one is taken out first, so that it cannot
// hide that the shorter one is missing.
const HIDDEN_BY = new Map([
  ['cancelled', 'cancelledBy'],
  ['YYYY-MM', 'YYYY-MM-DDTHH:MM'],
]);

// The names of the examples and the code names count as the same word, so that an example of the brief is still found
// after a name in it was replaced. The capital letters count here: "treinador" in small letters is an ordinary word.
const NAME = /(?<![\p{L}\p{N}_])(?:Ana|Bruno|Carla|Léo|Treinador|Aluno\d+)(?![\p{L}\p{N}_])/gu;

function comparable(text: string): string {
  return text.replace(NAME, 'NOME').toLowerCase();
}

// The new texts of version 2, word for word as design 0026 gives them.
const PEOPLE_HAVE_CODE_NAMES = `People have code names. The trainer is Treinador. A student is Aluno with a number, in one word, for example Aluno901. The number is part of the name, so always write it in full. A code name does not show if the person is a man or a woman: "a Aluno901" and "o Aluno901" are both normal. In small letters, treinador is only the ordinary word. Some names are also ordinary words in Portuguese, so a code name can stand where no person is meant, for example in "esqueci a garrafa Aluno901".`;

const TWO_NEW_POINTS = `- A message is about one person of a pair, but only "ele" or "ela" says which one, and no other message shows it. person is null.
- A class or a payment depends on somebody who is named, but is not in students. It can be a nickname of a student. person is null.`;

const A_NICKNAME_CAN_BE_A_WORD = `A nickname can also be an ordinary word in small letters. Then the sentence shows if a person is meant.

Example: message m1, at 2026-12-22T18:00 (Tuesday), from Treinador: a lê não vem amanhã
Answer: one event: result not_clear, proof m1, ask Treinador, everything else null. "lê" is usually a verb, but in this sentence it can only be a person who is not in students. "hide" has one entry: the text "lê" with the message m1. In "ela lê o treino depois", "lê" is only the verb.`;

const CODE_NAME_IS_NO_PLACEHOLDER = `A code name is not a placeholder: write it into person and ask as usual.`;

const HEALTH_IS_NEVER_THE_CLASS = `[SAUDE] is never the class itself: "cancelei o [SAUDE] de hoje" cancels no class. A payment for [SAUDE] is not a payment to the trainer.`;

const REMOVED_PARTS = `[removido] is any other private part. It can also hide a date, a time or an amount that stood next to it. If it is not possible to know the class without it, the answer is not_clear. If somebody writes that they paid, and [removido] stands in place of the amount, it is a payment with an empty amount (null).

[removido] can also stand for a person: somebody who is not in this chat, or a name that several people have. It is never a reason to choose a student of this chat. In a group, a message that is only about [removido] changes nothing. In the private chat, it is not_clear, with the trainer to ask. At the start of a sentence, it can also be an ordinary word: "[removido] a mensagem, amanhã fico em casa" is the author saying that they are not coming.

Example: message m1, at 2026-12-23T07:30 (Wednesday), from Treinador: o [removido] cancelou, então chego mais cedo
Answer: one event: result nothing, everything else null. The class of Aluno901 at 08:00 is not cancelled, because m1 is about somebody else.`;

const WHAT_TO_HIDE = `8. WHAT TO HIDE

Put into "hide" everything private that can still be read, from new and earlier messages:
- anything about somebody's health.
- the name of a person, also a nickname or a surname. A code name is not private.
- a CPF (the Brazilian tax number of a person), a phone number, a card number, or the number of another document.
- an email, a link, a username, a home address, a bank account, or a password.

Dates, times, amounts, and the names of places and companies are not private. Each entry has two fields:
- text: the private text, word for word. The exact words, and no more than needed. Never a placeholder or a code name.
- message: the id of the message that it is in.

Example: message m1, from Aluno902: semana passada acordei mal um dia. meu CPF é 12 34 56 78 90 0
Answer: one event with the result nothing, everything else null. "hide" has two entries: the text "acordei mal" with the message m1, and the text "12 34 56 78 90 0" with the message m1.

Example: message m1, from Aluno901: a prima Paula tá com [SAUDE], o fixo dela é 2130-2245. mas hoje eu vou
Answer: one event with the result nothing, everything else null. "hide" has two entries: the text "Paula" with the message m1, and the text "2130-2245" with the message m1.`;

// One section of the instructions, from its numbered heading to the next one. A missing or empty section is an error,
// so that no check compares with an empty text.
function section(number: number): string {
  const parts = INSTRUCTIONS.split(/^(?=\d+\. [A-Z])/m);
  const found = parts.find((part) => part.startsWith(`${String(number)}. `));
  if (found === undefined) throw new Error(`the instructions have no section ${String(number)}`);
  if (found.slice(found.indexOf('\n') + 1).trim() === '') {
    throw new Error(`section ${String(number)} of the instructions is empty`);
  }
  return found;
}

describe('the instructions for the model', () => {
  it.each([
    'given',
    'missed',
    'cancelled',
    'moved',
    'payment',
    'nothing',
    'not_clear',
    'person',
    'classAt',
    'cancelledBy',
    'proof',
    'YYYY-MM-DDTHH:MM',
    'YYYY-MM',
    '[SAUDE]',
    '[NUMERO]',
    '[removido]',
  ])('contain %s', (word) => {
    const longer = HIDDEN_BY.get(word);
    const text = longer === undefined ? INSTRUCTIONS : INSTRUCTIONS.replaceAll(longer, ' ');
    expect(text).toContain(word);
  });

  it('are compared with at least 15 texts of the brief, so the table is read correctly', () => {
    expect(forbiddenTexts().length).toBeGreaterThanOrEqual(15);
  });

  it('are compared with a name and a code name as the same word', () => {
    expect(comparable('o Aluno902 pagou 500 de dezembro')).toBe(comparable('o Bruno pagou 500 de dezembro'));
  });

  it('contain no example from the brief, whatever the capital letters and the names', () => {
    const instructions = comparable(INSTRUCTIONS);
    const found = forbiddenTexts().filter((text) => instructions.includes(comparable(text)));
    expect(found).toEqual([]);
  });

  it('are version 2', () => {
    expect({ INSTRUCTIONS_VERSION }).toEqual({ INSTRUCTIONS_VERSION: 2 });
  });

  // S36: a real student must not be taken for the one in an example.
  it('contain none of the four old names', () => {
    const found = INSTRUCTIONS.match(/(?<![\p{L}\p{N}_])(?:Ana|Bruno|Carla|Léo)(?![\p{L}\p{N}_])/gu);
    expect(found ?? []).toEqual([]);
  });

  it('have no code name of a student except Aluno901, Aluno902 and Aluno903', () => {
    const found = INSTRUCTIONS.match(/(?<![\p{L}\p{N}_])aluno\d+(?![\p{L}\p{N}_])/giu);
    expect([...new Set(found)].sort((a, b) => a.localeCompare(b))).toEqual(['Aluno901', 'Aluno902', 'Aluno903']);
  });

  // S37 and S38: the rules are there. Card #25 measures whether the model follows them.
  it.each([
    { name: 'how people are called', number: 1, text: PEOPLE_HAVE_CODE_NAMES },
    { name: 'the two new cases of not_clear', number: 3, text: TWO_NEW_POINTS },
    { name: 'that a nickname can be an ordinary word', number: 3, text: A_NICKNAME_CAN_BE_A_WORD },
    { name: 'that a code name is not a placeholder', number: 11, text: CODE_NAME_IS_NO_PLACEHOLDER },
    { name: 'that [SAUDE] is never the class', number: 11, text: HEALTH_IS_NEVER_THE_CLASS },
    { name: 'what [removido] can stand for', number: 11, text: REMOVED_PARTS },
  ])('say $name, in section $number', ({ number, text }) => {
    expect(section(number)).toContain(text);
  });

  it('ask in section 8 for every private part, with the new text and nothing else', () => {
    expect(section(8).trim()).toBe(WHAT_TO_HIDE.trim());
  });

  it('use no pronoun for a person: she, he, her, him or his', () => {
    const found = INSTRUCTIONS.match(/(?<![\p{L}\p{N}_])(?:she|he|her|him|his)(?![\p{L}\p{N}_])/giu);
    expect(found ?? []).toEqual([]);
  });

  it.each([
    "- trainer: the trainer's code name.",
    "- students: the students' code names.",
    'The author is a code name, or',
    '- person: the code name of the student',
    '- ask: the code name of the person to ask',
  ])('call a name a code name: %s', (line) => {
    expect(INSTRUCTIONS).toContain(line);
  });

  it('say only once who the trainer is', () => {
    expect(INSTRUCTIONS.split('The trainer is Treinador.')).toHaveLength(2);
  });

  it('no longer ask for not_clear when only the person is [removido]', () => {
    expect(INSTRUCTIONS).not.toContain('If it is not possible to know the person or the class without it');
  });
});
