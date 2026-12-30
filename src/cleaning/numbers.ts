// Numbers: the known forms such as a CPF or a phone number, single digits in a row, and all other long numbers. Dates,
// times and amounts stay. N1 to N5 are the rules under "Where a number begins and ends" in design 0026.
import { trimEnd, trimStart, type Mark, type Span } from './text.ts';

/** Digits that nothing separates. */
interface Group extends Span {
  digits: string;
  /** What stands between this group and the one before. */
  gap: string;
}

/** One or more groups that can be a number together. */
interface Candidate extends Span {
  digits: string;
  /** The number of digits before each gap. */
  gapsAfter: readonly number[];
  /** The characters of all gaps. */
  gaps: string;
  /** Every group is a day and a month, such as 2212. */
  onlyDays: boolean;
}

interface Form {
  length: number;
  /** A gap can stand only after so many digits. */
  gapsAfter: readonly number[];
  start?: RegExp;
  condition?: (candidate: Candidate) => boolean;
}

/** The table under "The table of forms" in design 0026, in the same order. It is changed there first. */
const FORMS: readonly Form[] = [
  // Cards with 16 and 15 digits, a CNPJ, and a card with 14 digits
  { length: 16, gapsAfter: [4, 8, 12] },
  { length: 15, gapsAfter: [4, 10] },
  { length: 14, gapsAfter: [2, 5, 8, 12] },
  // Only with both gaps, or an amount before a phone number would be hidden with it
  { length: 14, gapsAfter: [4, 10], condition: ({ gapsAfter }) => gapsAfter.length === 2 },
  // A mobile phone and a phone, first with 55 and then with a zero
  { length: 13, gapsAfter: [2, 4, 5, 9], start: /^55\d{2}9/ },
  { length: 13, gapsAfter: [2, 4, 7, 10], start: /^55\d{2}9/ },
  { length: 12, gapsAfter: [2, 4, 8], start: /^55/ },
  { length: 12, gapsAfter: [1, 3, 4, 8], start: /^0\d{2}9/ },
  { length: 11, gapsAfter: [1, 3, 7], start: /^0/ },
  // A CPF
  { length: 11, gapsAfter: [3, 6, 9] },
  // A mobile phone and a phone, first with an area code and then without
  { length: 11, gapsAfter: [2, 3, 7], start: /^[1-9]{2}9/ },
  { length: 11, gapsAfter: [2, 5, 8], start: /^[1-9]{2}9/ },
  { length: 10, gapsAfter: [2, 6], start: /^[1-9]{2}[2-9]/ },
  { length: 9, gapsAfter: [1, 5], start: /^9/ },
  {
    length: 8,
    gapsAfter: [4],
    start: /^[2-9]/,
    condition: ({ digits, gaps }) => /^[^-]*-[^-]*$/.test(gaps) && !isPair(digits.slice(0, 4), digits.slice(4)),
  },
];

/** The characters that can stand between two groups of a number. */
const GAP_CHARACTERS = ' \t\n._-/()';
const LONGEST_GAP = 4;
/** No number has more groups: a number of another country can have 15 single digits. */
const MOST_GROUPS = 15;
/** So many digits in one piece are always hidden. */
const LONG_PIECE = 10;
/** A + directly before a number, or with a space, a bracket, or both between them. With a space, no digit can stand before it. */
const PLUS_BEFORE = /\+\(?$|(?<!\d ?)\+ \(?$/;
const LONGEST_PLUS_BEFORE = '1 + ('.length;

/** The signs that join digits. */
const SIGNS = './-';
/** Any other number with so many digits is hidden. */
const LONG_NUMBER = 8;
/** The place of the rule for other long numbers in the list under "How the rules work together". */
const LONG_NUMBER_RANK = 6;
const HIDDEN = '[NUMERO]';

const SINGLE_DIGITS = 10;
/** The first character is the sign. */
const GAP_OF_SINGLE_DIGITS = /^[ .,\-/] ?$/;

/** A month and a year count only with a slash, and a year with two digits only after the same sign twice. */
const DATES = [
  /^(?<month>\d{1,2})\/(?<year>\d{4})$/,
  /^(?<day>\d{1,2})[./-](?<month>\d{1,2})[./-](?<year>\d{4})$/,
  /^(?<day>\d{1,2})(?<sign>[./-])(?<month>\d{1,2})\k<sign>(?<year>\d{2})$/,
  /^(?<year>\d{4})[./-](?<month>\d{1,2})[./-](?<day>\d{1,2})$/,
  /^(?<day>\d{2})(?<month>\d{2})(?<year>\d{4})$/,
  /^(?<year>\d{4})(?<month>\d{2})(?<day>\d{2})$/,
];
/** What can be a date inside a longer joined number. */
const DATES_INSIDE = [
  /(?<!\d)\d{1,2}(?<sign>[./-])\d{1,2}\k<sign>\d{4}(?!\d)/g,
  /(?<!\d)\d{4}(?<sign>[./-])\d{1,2}\k<sign>\d{1,2}(?!\d)/g,
];
const DAY_WITH_MONTH = /^(?<day>\d{1,2})[./-](?<month>\d{1,2})$/;

/** The dates, times and amounts of N2, from their start. Each one ends where a group of digits ends. */
const ITEMS = [
  // A day with a month
  /^(?<day>\d{1,2})[/-](?<month>\d{1,2})(?!\d)/,
  /^(?<day>\d{1,2})\.(?<month>\d{1,2})(?!\.?\d)/,
  // A date with the day first, and a month with a year
  /^(?<day>\d{1,2})(?<sign>[./-])(?<month>\d{1,2})\k<sign>(?<year>\d{4}|\d{2})(?!\d)/,
  /^(?<month>\d{1,2})\/(?<year>\d{4})(?!\d)/,
  // A time
  /^\d{1,2}[:h]\d{1,2}(?!\d)/i,
  // An amount with a point, and two kinds of amounts with cents
  /^\d{1,3}\.\d{3}(?!\.?\d)/,
  /^\d{1,3}\.\d{3},\d{2}(?!\d)/,
  /^\d{1,6},\d{1,2}(?!\d)/,
];
/** The longest item, and the point and the digit that must not follow some of them. */
const LONGEST_ITEM = '22/12/2026'.length + 2;
/** The characters of the row before a number, and how many of them count. */
const ROW_CHARACTERS = '0123456789.,:/-hH';
const LONGEST_ROW = 40;

/** The half of an amount, and then the half of a time or an amount, or an h. The first one is not for a number such as 98765-4321. */
const HALF_OF_AMOUNT = /^\.\d{3}(?![\p{L}\p{Nd}/:])/u;
const LAST_HALF = /^(?:[:,h]\d{2}|h)(?![\p{L}\p{Nd}/:])/iu;
/** With the letter that must not follow, which can have two code units. */
const LONGEST_HALF = '.640'.length + 2;

/** CPF, CNPJ, card and phone numbers, and 10 digits or more in one piece. */
export function findKnownNumbers(text: string): Span[] {
  return findNumbers(text).map(({ start, end }) => ({ start, end: endWithHalf(text, end) }));
}

/** N1. Every group of digits can start a number, also inside another one. Numbers that overlap become one. */
function findNumbers(text: string): Span[] {
  const groups = findGroups(withoutDates(text));
  const found: Span[] = [];
  for (const [index, first] of groups.entries()) {
    const number = findNumber(candidatesFrom(groups.slice(index, index + MOST_GROUPS)), hasPlus(text, first));
    if (number === undefined) continue;

    const last = found.at(-1);
    // N2 is not for a number that starts inside a hidden one, or one character after it.
    const isNextToLast = last !== undefined && first.start <= endWithHalf(text, last.end) + 1;
    const start = withSignBefore(text, isNextToLast ? first.start : startAfterItem(text, first, number.end));
    if (last !== undefined && start < last.end) last.end = Math.max(last.end, number.end);
    else found.push({ start, end: number.end });
  }
  return found;
}

/** N2. If the first group is the end of a date, a time or an amount, the number starts after it. */
function startAfterItem(text: string, first: Span, end: number): number {
  return endsItem(text, first) ? end - trimStart(text.slice(first.end, end), GAP_CHARACTERS).length : first.start;
}

/** N3. Every date with a year becomes letters. The length stays, so a place in the result is the same place in the text. */
function withoutDates(text: string): string {
  return text.replace(/\d[\d./-]*/g, (row) => {
    if (isDate(trimEnd(row, SIGNS))) return toLetters(row);
    return DATES_INSIDE.reduce((rest, pattern) => rest.replace(pattern, (date) => (isDate(date) ? toLetters(date) : date)), row);
  });
}

/** N4. A joined number with known numbers in it: only what can stay next to them is not hidden. */
function hideAround(text: string, joined: Span, first: Span, last: Span): Span {
  return {
    start: canStayNextToNumber(text.slice(joined.start, first.start)) ? first.start : joined.start,
    end: canStayNextToNumber(text.slice(last.end, joined.end)) ? last.end : joined.end,
  };
}

/** N5. A hidden number leaves no half of a time or an amount, so it ends after it. */
function endWithHalf(text: string, end: number): number {
  const endsWithFour = /\d{4}$/.test(text.slice(Math.max(0, end - 4), end));
  const amount = endsWithFour ? 0 : lengthOf(HALF_OF_AMOUNT, text.slice(end, end + LONGEST_HALF));
  return end + amount + lengthOf(LAST_HALF, text.slice(end + amount, end + amount + LONGEST_HALF));
}

function toLetters(text: string): string {
  return 'x'.repeat(text.length);
}

function findGroups(text: string): Group[] {
  let endBefore = 0;
  return Array.from(text.matchAll(/\d+/g), ({ 0: digits, index: start }) => {
    const gap = text.slice(endBefore, start);
    endBefore = start + digits.length;
    return { start, end: endBefore, digits, gap };
  });
}

/** The first group alone, then with the second one, and so on, as long as the gaps are allowed. */
function candidatesFrom(groups: readonly Group[]): Candidate[] {
  const candidates: Candidate[] = [];
  for (const { start, end, digits, gap } of groups) {
    const onlyDays = isDayAndMonth(digits);
    const last = candidates.at(-1);
    if (last === undefined) {
      candidates.push({ start, end, digits, gapsAfter: [], gaps: '', onlyDays });
    } else if (isGap(gap)) {
      candidates.push({
        start: last.start,
        end,
        digits: last.digits + digits,
        gapsAfter: [...last.gapsAfter, last.digits.length],
        gaps: last.gaps + gap,
        onlyDays: last.onlyDays && onlyDays,
      });
    } else {
      break;
    }
  }
  return candidates;
}

function isGap(gap: string): boolean {
  return gap.length <= LONGEST_GAP && trimStart(gap, GAP_CHARACTERS) === '';
}

/** All candidates start at the same place. After a +, the longer number counts, but +55 ends where its form ends. */
function findNumber(candidates: readonly Candidate[], afterPlus: boolean): Candidate | undefined {
  const inTheTable = findByForm(afterPlus ? candidates : candidates.filter(({ onlyDays }) => !onlyDays));
  if (afterPlus && inTheTable?.digits.startsWith('55') !== true) {
    const ofAnotherCountry = findNumberOfAnotherCountry(candidates);
    if (ofAnotherCountry !== undefined && ofAnotherCountry.end > (inTheTable?.end ?? 0)) return ofAnotherCountry;
  }
  return inTheTable ?? candidates.find(({ digits, gaps }) => gaps === '' && digits.length >= LONG_PIECE);
}

/** The first form of the table that fits. */
function findByForm(candidates: readonly Candidate[]): Candidate | undefined {
  return FORMS.map((form) => candidates.find((candidate) => fits(candidate, form))).find((candidate) => candidate !== undefined);
}

function fits(candidate: Candidate, { length, gapsAfter, start, condition }: Form): boolean {
  return candidate.digits.length === length
    && candidate.gapsAfter.every((place) => gapsAfter.includes(place))
    && (start?.test(candidate.digits) ?? true)
    && (condition?.(candidate) ?? true);
}

/** It has 8 to 15 digits and no slash, and takes as many groups as fit. */
function findNumberOfAnotherCountry(candidates: readonly Candidate[]): Candidate | undefined {
  const longest = candidates.findLast(({ digits, gaps }) => digits.length <= 15 && !gaps.includes('/'));
  return longest !== undefined && longest.digits.length >= 8 ? longest : undefined;
}

function hasPlus(text: string, { start }: Span): boolean {
  return PLUS_BEFORE.test(text.slice(Math.max(0, start - LONGEST_PLUS_BEFORE), start));
}

/** A + or a bracket directly before a number is hidden with it. */
function withSignBefore(text: string, start: number): number {
  const before = text.charAt(start - 1);
  return before === '+' || before === '(' ? start - 1 : start;
}

/** Read the row before the group from left to right. At each group, the longest item counts, and the next one starts after it. */
function endsItem(text: string, { start, end }: Span): boolean {
  const from = Math.max(0, start - LONGEST_ROW);
  const rowStart = from + trimEnd(text.slice(from, start), ROW_CHARACTERS).length;
  let itemEnd = rowStart;
  for (const group of findGroups(text.slice(rowStart, end))) {
    const at = rowStart + group.start;
    // The limit can cut the first group in half.
    const isCut = /\d/.test(text.charAt(at - 1));
    if (at >= itemEnd && !isCut) itemEnd = at + lengthOfItem(text.slice(at, at + LONGEST_ITEM));
  }
  return itemEnd === end;
}

function lengthOfItem(text: string): number {
  return Math.max(...ITEMS.map((pattern) => lengthOf(pattern, text)));
}

/** Ten or more digits with the same sign every time, as in a CPF that somebody dictates. One space can follow the sign. */
export function findSingleDigits(text: string): Span[] {
  const rows: (Span & { sign: string; count: number })[] = [];
  let before: Group | undefined;
  for (const group of findGroups(text)) {
    const { end, digits, gap } = group;
    const sign = gap.charAt(0);
    const last = rows.at(-1);
    if (digits.length === 1 && before?.digits.length === 1 && GAP_OF_SINGLE_DIGITS.test(gap)) {
      if (last?.end === before.end && last.sign === sign) {
        last.end = end;
        last.count += 1;
      } else {
        rows.push({ start: before.start, end, sign, count: 2 });
      }
    }
    before = group;
  }
  return rows.filter(({ count }) => count >= SINGLE_DIGITS).map(({ start, end }) => ({ start, end: endWithHalf(text, end) }));
}

/** Every other number with 8 digits or more. Points, dashes and slashes join digits, spaces and commas do not. */
export function findLongNumbers(text: string): Mark[] {
  // Without the halves after them. In `98765-4321,11.222.333-4`, the 11 belongs to the second number.
  const known = findNumbers(text);
  return Array.from(text.matchAll(/\d[\d./-]*/g), ({ 0: row, index: start }) => ({ start, end: start + trimEnd(row, SIGNS).length }))
    .flatMap((joined) => {
      const number = text.slice(joined.start, joined.end);
      if (number.replace(/\D/g, '').length < LONG_NUMBER) return [];
      const inside = known.filter(({ start, end }) => start < joined.end && end > joined.start);
      const [first] = inside;
      const last = inside.at(-1);
      if (first !== undefined && last !== undefined) return [hideAround(text, joined, first, last)];
      return canStay(number) ? [] : [joined];
    })
    .map(({ start, end }) => ({ start, end: endWithHalf(text, end), rank: LONG_NUMBER_RANK, to: HIDDEN }));
}

/** The four cases under "Other long numbers" in design 0026. */
function canStay(number: string): boolean {
  const [, one = '', other = ''] = /^(\d{4})[/-](\d{4})$/.exec(number) ?? [];
  return number.split(/-+/).every(isPartOfDates) || isPair(one, other) || isDateWithAmount(number) || isDate(number);
}

/** What can stand between two dashes. A date in one piece cannot. */
function isPartOfDates(part: string): boolean {
  return part.split(/[./]+/).every((small) => /^\d{1,2}$/.test(small))
    || isYear(part)
    || (isDate(part) && /\D/.test(part))
    || /^\d{1,2}\.\d{3}$/.test(part);
}

/** What stands before or after a known number in the same joined number. A year alone cannot stay, and nothing is always fine. */
function canStayNextToNumber(written: string): boolean {
  const rest = trimStart(trimEnd(written, SIGNS), SIGNS);
  return rest === '' || isDate(rest) || rest.split(/-+/).every((part) => (
    /^(?:\d{1,2}|\d{1,3}\.\d{3})$/.test(part) || isDayAndMonth(part) || isDateOrDay(part)
  ));
}

/** Two years, two times, two days or two round amounts. */
function isPair(one: string, other: string): boolean {
  return [isYear, isTime, isDayAndMonth, isRoundAmount].some((isKind) => isKind(one) && isKind(other));
}

/** They have a dash between them. The date can have dashes too. */
function isDateWithAmount(number: string): boolean {
  const first = number.indexOf('-');
  const last = number.lastIndexOf('-');
  return (isDateOrDay(number.slice(0, last)) && isAmount(number.slice(last + 1)))
    || (isAmount(number.slice(0, first)) && isDateOrDay(number.slice(first + 1)));
}

function isDateOrDay(text: string): boolean {
  return isDate(text) || lengthOf(DAY_WITH_MONTH, text) > 0;
}

/** A date with a year, with signs or in one piece. A month with a year is one too. */
function isDate(text: string): boolean {
  return DATES.some((pattern) => lengthOf(pattern, text) > 0);
}

/** The length of what the pattern finds, or 0. A day, a month and a year in it have to exist. */
function lengthOf(pattern: RegExp, text: string): number {
  const match = pattern.exec(text);
  const { day = '1', month = '1', year = '2026' } = match?.groups ?? {};
  return match !== null && isDay(day) && isMonth(month) && isYear(year) ? match[0].length : 0;
}

/** In one piece, such as 2212. */
function isDayAndMonth(digits: string): boolean {
  return digits.length === 4 && isDay(digits.slice(0, 2)) && isMonth(digits.slice(2));
}

function isDay(digits: string): boolean {
  return isBetween(digits, 1, 31);
}

function isMonth(digits: string): boolean {
  return isBetween(digits, 1, 12);
}

/** 2020 to 2039. The patterns decide where a year can have only two digits. */
function isYear(digits: string): boolean {
  return /^(?:20)?[23]\d$/.test(digits);
}

/** Such as 1830. The hour is 05 to 23. */
function isTime(digits: string): boolean {
  return digits.length === 4 && isBetween(digits.slice(0, 2), 5, 23) && isBetween(digits.slice(2), 0, 59);
}

function isAmount(digits: string): boolean {
  return /^\d{3,4}$/.test(digits);
}

function isRoundAmount(digits: string): boolean {
  return isAmount(digits) && !digits.startsWith('0') && Number(digits) % 50 === 0;
}

function isBetween(digits: string, min: number, max: number): boolean {
  return /^\d{1,2}$/.test(digits) && Number(digits) >= min && Number(digits) <= max;
}
