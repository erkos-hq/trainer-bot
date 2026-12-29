// Numbers: the known forms such as a CPF or a phone number, single digits in a row, and all other long numbers. Dates,
// times and amounts stay.
import { trimEnd, type Mark, type Span } from './text.ts';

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

/** The table in part 5 of the plan in design 0026, in the same order. It is changed there first. */
const FORMS: readonly Form[] = [
  // Two kinds of cards, and a CNPJ
  { length: 16, gapsAfter: [4, 8, 12] },
  { length: 15, gapsAfter: [4, 10] },
  { length: 14, gapsAfter: [2, 5, 8, 12] },
  // A mobile phone and a phone, first with 55 and then with a zero
  { length: 13, gapsAfter: [2, 4, 5, 9], start: /^55\d{2}9/ },
  { length: 12, gapsAfter: [2, 4, 8], start: /^55/ },
  { length: 12, gapsAfter: [1, 3, 4, 8], start: /^0\d{2}9/ },
  { length: 11, gapsAfter: [1, 3, 7], start: /^0/ },
  // A CPF
  { length: 11, gapsAfter: [3, 6, 9] },
  // A mobile phone and a phone, first with an area code and then without
  { length: 11, gapsAfter: [2, 3, 7], start: /^[1-9]{2}9/ },
  { length: 10, gapsAfter: [2, 6], start: /^[1-9]{2}[2-9]/ },
  { length: 9, gapsAfter: [1, 5], start: /^9/ },
  {
    length: 8,
    gapsAfter: [4],
    start: /^[2-9]/,
    condition: ({ digits, gaps }) => gaps === '-' && !isPair(digits.slice(0, 4), digits.slice(4)),
  },
];

const GAP = /^[ .\-/()]{1,3}$/;
/** No number has more groups: a number of another country can have ten single digits. */
const MOST_GROUPS = 10;
/** So many digits in one piece are always hidden. A number of another country ends when it has them. */
const LONG_PIECE = 10;

/** The signs that join digits. */
const SIGNS = './-';
/** Any other number with so many digits is hidden. */
const LONG_NUMBER = 8;
/** The place of the rule for other long numbers in the list under "How the rules work together". */
const LONG_NUMBER_RANK = 6;
const HIDDEN = '[NUMERO]';

const SINGLE_DIGITS = 10;
const GAP_OF_SINGLE_DIGITS = /^[ .,\-/] ?$/;

/** A month and a year count only with a slash. */
const DATES = [
  /^(?<month>\d{1,2})\/(?<year>\d{4})$/,
  /^(?<day>\d{1,2})[./-](?<month>\d{1,2})[./-](?<year>\d{4})$/,
  /^(?<year>\d{4})[./-](?<month>\d{1,2})[./-](?<day>\d{1,2})$/,
  /^(?<day>\d{2})(?<month>\d{2})(?<year>\d{4})$/,
  /^(?<year>\d{4})(?<month>\d{2})(?<day>\d{2})$/,
];

/** CPF, CNPJ, card and phone numbers, and 10 digits or more in one piece. */
export function findKnownNumbers(text: string): Span[] {
  const groups = findGroups(withoutDates(text));
  const found: Span[] = [];
  for (const [index, group] of groups.entries()) {
    if (group.start < (found.at(-1)?.end ?? 0)) continue;
    const number = findNumber(text, candidatesFrom(groups.slice(index, index + MOST_GROUPS)));
    if (number === undefined) continue;
    const before = text.charAt(number.start - 1);
    found.push({ start: before === '+' || before === '(' ? number.start - 1 : number.start, end: number.end });
  }
  return found;
}

/** Every date with a year becomes letters. The length stays, so a place in the result is the same place in the text. */
function withoutDates(text: string): string {
  return text.replace(/[\d./-]+/g, (row) => (isDate(trimEnd(row, SIGNS)) ? 'x'.repeat(row.length) : row));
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
    } else if (GAP.test(gap)) {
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

/** The first form that fits. All candidates start at the same place. */
function findNumber(text: string, candidates: readonly Candidate[]): Candidate | undefined {
  const [inOnePiece] = candidates;
  const hasPlus = inOnePiece !== undefined && text.charAt(inOnePiece.start - 1) === '+';
  const inTheTable = FORMS.map((form) => candidates.find((candidate) => fits(candidate, form)));
  const all = hasPlus ? [...inTheTable, findNumberOfAnotherCountry(candidates)] : inTheTable;
  const found = all.find((candidate) => candidate !== undefined && standsAlone(text, candidate) && (hasPlus || !candidate.onlyDays));
  if (found !== undefined) return found;
  return inOnePiece !== undefined && inOnePiece.digits.length >= LONG_PIECE ? inOnePiece : undefined;
}

function fits(candidate: Candidate, { length, gapsAfter, start, condition }: Form): boolean {
  return candidate.digits.length === length
    && candidate.gapsAfter.every((place) => gapsAfter.includes(place))
    && (start?.test(candidate.digits) ?? true)
    && (condition?.(candidate) ?? true);
}

/** It has 8 to 15 digits. The group that reaches 10 digits is the last one, so that the amount in `+1 202 555 0143 900` stays. */
function findNumberOfAnotherCountry(candidates: readonly Candidate[]): Candidate | undefined {
  const withoutSlash = candidates.filter(({ gaps }) => !gaps.includes('/'));
  const longest = withoutSlash.find(({ digits }) => digits.length >= LONG_PIECE) ?? withoutSlash.at(-1);
  return longest !== undefined && longest.digits.length >= 8 && longest.digits.length <= 15 ? longest : undefined;
}

/** It does not begin or end in the middle of a longer number or a time. */
function standsAlone(text: string, { start, end }: Span): boolean {
  return !/\d[.,:/-]$/.test(text.slice(Math.max(0, start - 2), start)) && !/^[.,:/-]\d/.test(text.slice(end, end + 2));
}

/** Ten or more digits with the same gap every time, as in a CPF that somebody dictates. */
export function findSingleDigits(text: string): Span[] {
  const rows: (Span & { gap: string; count: number })[] = [];
  let before: Group | undefined;
  for (const group of findGroups(text)) {
    const { end, digits, gap } = group;
    const last = rows.at(-1);
    if (digits.length === 1 && before?.digits.length === 1 && GAP_OF_SINGLE_DIGITS.test(gap)) {
      if (last?.end === before.end && last.gap === gap) {
        last.end = end;
        last.count += 1;
      } else {
        rows.push({ start: before.start, end, gap, count: 2 });
      }
    }
    before = group;
  }
  return rows.filter(({ count }) => count >= SINGLE_DIGITS).map(({ start, end }) => ({ start, end }));
}

/** Every other number with 8 digits or more. Points, dashes and slashes join digits, spaces and commas do not. */
export function findLongNumbers(text: string): Mark[] {
  return Array.from(text.matchAll(/\d[\d./-]*/g), ({ 0: row, index: start }) => ({ start, number: trimEnd(row, SIGNS) }))
    .filter(({ number }) => number.replace(/\D/g, '').length >= LONG_NUMBER && !canStay(number))
    .map(({ start, number }) => ({ start, end: start + number.length, rank: LONG_NUMBER_RANK, to: HIDDEN }));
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
  const [, day = '', month = ''] = /^(\d{1,2})[./](\d{1,2})$/.exec(text) ?? [];
  return isDate(text) || (isDay(day) && isMonth(month));
}

/** A date with a year, with signs or in one piece. A month with a year is one too. */
function isDate(text: string): boolean {
  return DATES.some((pattern) => {
    const { day = '1', month = '', year = '' } = pattern.exec(text)?.groups ?? {};
    return isDay(day) && isMonth(month) && isYear(year);
  });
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

function isYear(digits: string): boolean {
  return /^20[23]\d$/.test(digits);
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
