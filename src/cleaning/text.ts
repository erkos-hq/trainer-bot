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
  /** Small letters without accents, but ç stays. */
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
/** From this code on, letters and digits are full-width or styled, such as `７` and `𝐀`. */
const FIRST_STYLED = 0xff10;
/** The joiner U+200D has a rule of its own. */
const NOT_REMOVED = '\n\t\u200d';
/** A joiner that does not stand between two parts of an emoji. */
const LOOSE_JOINER = /(?<![\p{Extended_Pictographic}\p{Emoji_Modifier}\ufe0f])\u200d|\u200d(?!\p{Extended_Pictographic})/gu;

const CODE_NAME = /^(?:Aluno\d+|Treinador)$/;

/** Give the same text always the same characters. The order counts: the steps before NFC can leave a letter and its accent apart. */
export function makeUniform(text: string): string {
  return text
    .replace(/[\p{L}\p{Nd}]/gu, withoutStyle)
    .replaceAll('\r\n', '\n')
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, (character) => (OTHER_LINE_BREAKS.includes(character) ? '\n' : character))
    .replace(/[\p{Cc}\p{Cf}]/gu, (character) => (NOT_REMOVED.includes(character) ? character : ''))
    .replace(LOOSE_JOINER, '')
    .replace(/\p{Zs}/gu, ' ')
    .replace(/[\p{Pd}\u2212]/gu, '-')
    .normalize('NFC');
}

/** Only these characters get the form NFKC. For the whole text, it would change `2ª feira` and `1º`. */
function withoutStyle(character: string): string {
  return Number(character.codePointAt(0)) < FIRST_STYLED ? character : character.normalize('NFKC');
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

/** A word is a whole row of letters with their accents. `\b` does not know letters with accents. */
export function findWords(text: string): Word[] {
  let endBefore = 0;
  return Array.from(text.matchAll(/\p{L}[\p{L}\p{M}]*/gu), ({ 0: raw, index: start }) => {
    const joined = /^(?:[ -]{1,2}|['\u2019])$/.test(text.slice(endBefore, start));
    endBefore = start + raw.length;
    // `fold` has to keep an accent that is a character of its own. Here it can go.
    const folded = withoutMarks(fold(raw));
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
