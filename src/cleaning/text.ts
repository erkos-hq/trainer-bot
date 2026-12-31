// The tools that all rules of the cleaning share. Every rule looks at the same text and only marks places in it.

/** A place in the text. `end` is not included. */
export interface Span { start: number; end: number }

export interface Mark extends Span {
  /** The place of the rule in the list under "How the rules work together" in design 0026. The lowest one wins. */
  rank: number;
  /** What comes in its place. */
  to: string;
  /** Only if it hides a person: the code names that are possible, or none. */
  possible?: string[];
}

export interface Word extends Span {
  /** As written. */
  raw: string;
  /** Small letters without accents and without apostrophes, but ç stays. */
  folded: string;
  /** The same, and ç is c. */
  plain: string;
  /** Only one or two spaces or dashes, or one apostrophe, stand between this word and the one before. */
  joined: boolean;
}

/** A [removido] that stands for a person. */
export interface HiddenPerson {
  /** Where this [removido] starts in the version for Claude. */
  at: number;
  /** The code names that are possible. None: nobody of this chat. */
  possible: string[];
}

/** Every line break of one character, apart from the normal one. */
const OTHER_LINE_BREAKS = '\r\u000b\u000c\u0085\u2028\u2029';
/** Letters, digits and the full-width signs. They can be styled, such as `７`, `𝐀` and `＠`. */
const CAN_BE_STYLED = /[\p{L}\p{Nd}\uff01-\uff5e]/gu;
/** For the whole text, NFKC would change `2ª feira` and `1º`, and some emoji are letters too. */
const KEEPS_STYLE = /[ªº\p{Extended_Pictographic}]/u;
/** The joiner U+200D has a rule of its own, and U+FE0F is removed with the accents. */
const NOT_REMOVED = '\n\t\u200d\ufe0f';
/** A joiner that does not stand between two parts of an emoji. */
const LOOSE_JOINER = /(?<![\p{Extended_Pictographic}\p{Emoji_Modifier}\ufe0f])\u200d|\u200d(?!\p{Extended_Pictographic})/gu;

/** An accent or another mark without a letter of its own. U+FE0F stays in an emoji such as `❤️`. */
const LOOSE_MARK = /(?!(?<=\p{Extended_Pictographic})\ufe0f)\p{M}/gu;

/** One of the five signs that people type as an apostrophe. It has no flag g, so `test` always starts at the first character. */
export const APOSTROPHE = /['\u2019\u2018\u00b4\u0060]/;
/** A whole row of letters with their accents. `\b` does not know letters with accents. */
const WORD = /\p{L}[\p{L}\p{M}]*/gu;
/** The same, and an apostrophe between two letters belongs to it. */
const NAME_WORD = /\p{L}(?:[\p{L}\p{M}]|['\u2019\u2018\u00b4\u0060](?=\p{L}))*/gu;

const CODE_NAME = /^(?:Aluno\d+|Treinador)$/;

/**
 * Give the same text always the same characters. The order counts: the steps before NFC can leave a letter and its accent
 * apart, and only after NFC is it clear which accents belong to no letter.
 */
export function makeUniform(text: string): string {
  return text
    .replace(CAN_BE_STYLED, withoutStyle)
    .replaceAll('\r\n', '\n')
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, (character) => (OTHER_LINE_BREAKS.includes(character) ? '\n' : character))
    .replace(/[\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/gu, (character) => (NOT_REMOVED.includes(character) ? character : ''))
    .replace(LOOSE_JOINER, '')
    .replace(/[\p{Zs}\u2800]/gu, ' ')
    .replace(/[\p{Pd}\u2212]/gu, '-')
    .normalize('NFC')
    .replace(LOOSE_MARK, '');
}

function withoutStyle(character: string): string {
  return KEEPS_STYLE.test(character) ? character : character.normalize('NFKC');
}

/** Small letters without accents, but ç stays. The length stays too, so a place in the result is the same place in the text. */
export function fold(text: string): string {
  return Array.from(text, foldCharacter).join('');
}

function foldCharacter(character: string): string {
  const small = character.toLowerCase();
  if (small === 'ç') return small;
  const folded = withoutMarks(small.normalize('NFD'));
  return folded.length === character.length ? folded : character;
}

function withoutMarks(text: string): string {
  return text.replace(/\p{M}/gu, '');
}

function toPlain(folded: string): string {
  return folded.replaceAll('ç', 'c');
}

/** The text without these characters at its start. */
export function trimStart(text: string, characters: string): string {
  let start = 0;
  while (start < text.length && characters.includes(text.charAt(start))) start += 1;
  return text.slice(start);
}

/** The text without these characters at its end. */
export function trimEnd(text: string, characters: string): string {
  let end = text.length;
  while (end > 0 && characters.includes(text.charAt(end - 1))) end -= 1;
  return text.slice(0, end);
}

/** An apostrophe ends a word, so `d'Ana` has two. */
export function findWords(text: string): Word[] {
  return findAllWords(text, WORD);
}

/** For the search for names, in which `D'Angelo` is one word. In `folded` and `plain`, it is the same as `Dangelo`. */
export function findNameWords(text: string): Word[] {
  return findAllWords(text, NAME_WORD);
}

function findAllWords(text: string, pattern: RegExp): Word[] {
  let endBefore = 0;
  return Array.from(text.matchAll(pattern), ({ 0: raw, index: start }) => {
    const before = text.slice(endBefore, start);
    const joined = /^[ -]{1,2}$/.test(before) || (before.length === 1 && APOSTROPHE.test(before));
    endBefore = start + raw.length;
    // `fold` has to keep an accent that is a character of its own. Here it can go.
    const folded = withoutMarks(fold(raw)).split(APOSTROPHE).join('');
    return { start, end: endBefore, raw, folded, plain: toPlain(folded), joined };
  });
}

/**
 * Marks that share a character become one mark over both places, also in a chain. The lowest rank decides what it is. If
 * the rank is the same, the one that starts first does, and then the one that comes first in the list. The result is sorted.
 */
export function mergeMarks(marks: readonly Mark[]): Mark[] {
  const merged: Mark[] = [];
  for (const mark of marks.toSorted((one, other) => one.start - other.start)) {
    const last = merged.at(-1);
    if (last === undefined || mark.start >= last.end) {
      merged.push(mark);
    } else {
      const winner = mark.rank < last.rank ? mark : last;
      merged.splice(-1, 1, { ...winner, start: last.start, end: Math.max(last.end, mark.end) });
    }
  }
  return merged;
}

/**
 * Replace everything at once. The marks have to come from `mergeMarks`. A code name gets a space if it would touch a
 * letter or a digit in the result. Otherwise `Ana18h` would become `Aluno718h`.
 */
export function replaceMarks(text: string, merged: readonly Mark[]): { text: string; hiddenPeople: HiddenPerson[] } {
  const hiddenPeople: HiddenPerson[] = [];
  let result = '';
  let done = 0;
  for (const [index, { start, end, to, possible }] of merged.entries()) {
    const next = merged.at(index + 1);
    const after = next?.start === end ? next.to : text.slice(end, end + 2);
    const isCodeName = CODE_NAME.test(to);
    result += text.slice(done, start);
    if (isCodeName && /[\p{L}\p{Nd}]$/u.test(result.slice(-2))) result += ' ';
    if (possible !== undefined) hiddenPeople.push({ at: result.length, possible });
    result += to;
    if (isCodeName && /^[\p{L}\p{Nd}]/u.test(after)) result += ' ';
    done = end;
  }
  return { text: result + text.slice(done), hiddenPeople };
}

/** The words of a list with commas, in the form `plain`. */
export function toSet(list: string): ReadonlySet<string> {
  return new Set(list.split(',').map((word) => toPlain(fold(word.trim()))));
}
