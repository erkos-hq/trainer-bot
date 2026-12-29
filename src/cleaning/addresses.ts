// Everything with a fixed format that is not only a number: "copia e cola" codes, links, emails, random Pix keys and a
// CNPJ with letters. Capital and small letters make no difference in this file. W1 to W6 are the rules under "Where a
// link, an email or a username begins and ends" in design 0026.
import { findWords, toSet, trimEnd, trimStart, type Span, type Word } from './text.ts';

// The three lists are copied from "Word lists" in design 0026. They are changed there first.

/** An address with such an ending is a link only with a slash. */
const ENDINGS = toSet(`
  com, net, org, br, me, app, io, co, ly, gl, be, tv, link, site, online, page, info, dev, store, shop, club, fit, pro,
  bio, ee, to, gg, us, pt
`);

/** They can decide if a class was cancelled, so they stay next to a link, an email or a username. */
const DECIDING_WORDS = toSet(`
  não, n, nem, nunca, num, naum, sim, hoje, hj, amanhã, ontem, vou, vai, segunda, terça, quarta, quinta, sexta, sábado,
  domingo
`);

/** Every word that begins like this is a deciding word too. */
const BEGINNINGS_OF_DECIDING_WORDS = Array.from(toSet('cancel, falt, desmarc, desmarq, remarc, remarq'));

const PIX_CODE_START = '000201';
/** Where the end of a code starts. The four characters after 6304 are not part of the match, because they can be the next 6304. */
const PIX_CODE_END = /6304(?=[\da-f]{4})/gi;
const PIX_CODE_END_LENGTH = 8;
/** A code without its end is still a code if it names the Pix system. */
const PIX_SYSTEM = 'br.gov.bcb.pix';

/** A space, a comma, a bracket and everything else that is not in this list ends a piece. */
const PIECE = /[\p{L}\p{Nd}.:/?#@!$&'*+=%_~-]+/gu;
/** The characters of an address such as example.com. */
const ADDRESS_ROW = /[\p{L}\p{Nd}.-]+/gu;
/** An address without a path ends after the last one (W2). In `www.br-mariasilva.fit`, `.br` is only a part of the name. */
const LAST_ENDING = /(?<!\bwww)\.(?:com|net|org|br)(?![\p{L}\p{Nd}])/giu;

const HTTP = /https?:\/\//i;
const WWW = /(?<![\p{L}\p{Nd}])www\./iu;
const WITH_BR = /\.br(?![\p{L}\p{Nd}])/iu;
/** The beginning of a link without anything after it. */
const ONLY_BEGINNING = /^(?:https?:\/\/|www)$/i;

const NAME_ROW = /[\p{L}\p{Nd}._%+-]+/gu;
const SIGNS_IN_NAME = '._%+-';
const ADDRESS_OF_EMAIL = /^[\p{L}\p{Nd}.-]*\.\p{L}+/u;
/** The address of an email without its ending. A point belongs to it only if a letter follows. */
const SHORT_ADDRESS = /^[\p{L}_](?:[\p{L}\p{Nd}_-]|\.(?=\p{L})){2,}/u;
/** No address of an email is longer. */
const MOST_AFTER_AT = 255;

/** Directly before a deciding word, they stay with it. */
const SIGNS_BEFORE_WORD = '.:!?\'*_~/-=&#+$%@,;()[]';

const RANDOM_KEY = /[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/gi;

const CNPJ_WITH_SIGNS = /[\da-z]{2}\.[\da-z]{3}\.[\da-z]{3}\/[\da-z]{4}-?\d{2}/gi;
const CNPJ_IN_ONE_PIECE = /(?<![\p{L}\p{Nd}])[\da-z]{12}\d{2}(?![\p{L}\p{Nd}])/giu;

/** A row of the characters that links and emails can have. */
interface Piece extends Span { lastSlash: number }

/** A row of the characters that an address can have, or the rest of it. */
interface Row extends Span { isOfEmail: boolean }

/** "Copia e cola" codes. A paragraph ends at the next empty line. */
export function findPixCodes(text: string): Span[] {
  return split({ start: 0, end: text.length }, text, '\n\n').flatMap((paragraph) => findPixCodesIn(paragraph, text));
}

/** From the first start to the last end. What comes after it can only have damaged codes. */
function findPixCodesIn(paragraph: Span, text: string): Span[] {
  const written = text.slice(paragraph.start, paragraph.end);
  const first = written.indexOf(PIX_CODE_START);
  const last = Array.from(written.matchAll(PIX_CODE_END)).at(-1);
  if (first === -1) return [];
  if (last === undefined || last.index < first) return findDamagedPixCodes(paragraph, text);

  const code = { start: paragraph.start + first, end: paragraph.start + last.index + PIX_CODE_END_LENGTH };
  return [code, ...findDamagedPixCodes({ start: code.end, end: paragraph.end }, text)];
}

/** From the first start in a line to the end of this line. */
function findDamagedPixCodes(place: Span, text: string): Span[] {
  return split(place, text, '\n').flatMap(({ start, end }) => {
    const line = text.slice(start, end);
    const first = line.indexOf(PIX_CODE_START);
    return first !== -1 && line.slice(first).toLowerCase().includes(PIX_SYSTEM) ? [{ start: start + first, end }] : [];
  });
}

/** The parts of a place in the text, without the separator between them. */
function split(place: Span, text: string, separator: string): Span[] {
  let next = place.start;
  return text.slice(place.start, place.end).split(separator).map((part) => {
    const start = next;
    next = start + part.length + separator.length;
    return { start, end: start + part.length };
  });
}

/** Links and emails, without the signs around them. The places can overlap. */
export function findAddresses(text: string): Span[] {
  const emails = findEmails(text);
  return [...emails, ...findLinks(text, new Set(emails.map(({ start }) => text.indexOf('@', start) + 1)))];
}

/** Every @ can have an email, whatever stands around it (W1). */
function findEmails(text: string): Span[] {
  return findAll(text, NAME_ROW).flatMap(({ start, end }) => {
    const { length } = trimStart(text.slice(start, end), SIGNS_IN_NAME);
    if (length === 0 || text.charAt(end) !== '@') return [];
    const name = { start: end - length, end };
    const email = findEmail(text, name) ?? findShortEmail(text, name);
    return email === undefined ? [] : [email];
  });
}

/** If a sign stands before the @, as in `não vou.@ana_souza`, this is a username. It is an email only if W2 finds its end. */
function findEmail(text: string, name: Span): Span | undefined {
  const address = firstMatch(afterAt(text, name), ADDRESS_OF_EMAIL);
  if (address === '') return undefined;

  const start = startOfAddress(text, name);
  const length = lengthToLastEnding(address);
  if (length !== undefined) return { start, end: name.end + 1 + length };
  return touchesAt(text, name) ? withoutWordsAtEnd(text, { start, end: name.end + 1 + address.length }) : undefined;
}

/** An email without its ending. `3x5@rpe8` is none, because a digit stands before the only letter of its name. */
function findShortEmail(text: string, name: Span): Span | undefined {
  const first = text.slice(name.start, name.end).search(/(?<![\p{L}\p{Nd}])\p{L}/u);
  const address = firstMatch(afterAt(text, name), SHORT_ADDRESS);
  if (first === -1 || address === '' || !touchesAt(text, name)) return undefined;

  const start = startOfAddress(text, { start: name.start + first, end: name.end });
  return withoutWordsAtEnd(text, { start, end: endBeforeHalf(text, start, name.end + 1 + address.length) });
}

function afterAt(text: string, { end }: Span): string {
  return text.slice(end + 1, end + 1 + MOST_AFTER_AT);
}

/** A letter, a digit or an underscore stands directly before the @. */
function touchesAt(text: string, { end }: Span): boolean {
  return /[\p{L}\p{Nd}_]$/u.test(text.slice(Math.max(0, end - 2), end));
}

/** `addressesOfEmails` has the places where they start. After a username, a link can start directly after the @ too. */
function findLinks(text: string, addressesOfEmails: ReadonlySet<number>): Span[] {
  const links: Span[] = [];
  for (const { start, end } of findAll(text, PIECE)) {
    const written = text.slice(start, end);
    const piece = { start, end, lastSlash: start + written.lastIndexOf('/') };
    for (const row of findAll(written, ADDRESS_ROW)) {
      // A link with a path can go on over this row.
      const next = Math.max(start + row.start, links.at(-1)?.end ?? 0);
      links.push(...findLinksIn({ start: next, end: start + row.end, isOfEmail: addressesOfEmails.has(next) }, piece, text));
    }
  }
  return links;
}

/** The links that start in this row of an address. After a link without a path, the rest of the row is searched again. */
function findLinksIn(row: Row, piece: Piece, text: string): Span[] {
  const start = startOfLink(row, piece, text);
  if (start === undefined) return [];
  const end = endOfLink(start, piece, text);
  if (end === undefined) return [];
  const rest = { start: end, end: row.end, isOfEmail: false };
  return [{ start: startOfAddress(text, { start, end }), end }, ...findLinksIn(rest, piece, text)];
}

/** The first place in the row that fits one of the forms. */
function startOfLink(row: Row, piece: Piece, text: string): number | undefined {
  const written = text.slice(row.start, row.end);
  const address = trimStart(written, '.-');
  const isLink = WITH_BR.test(address) || (isEnding(firstMatch(address, /\.\p{L}+$/u)) && isBeforeSlash(row.end, piece, text));
  const http = text.slice(row.start, row.end + '://'.length).search(HTTP);

  // The address of an email starts no link, but `https://` is never a part of such an address.
  const isOnlyEmail = row.isOfEmail && !hasSecondAddress(written);
  const places = isOnlyEmail ? [http] : [isLink ? written.length - address.length : -1, written.search(WWW), http];
  const place = places.find((found) => found !== -1);
  return place === undefined ? undefined : row.start + place;
}

/** As in `maria@example.com.instagram.com/exemplo`. */
function hasSecondAddress(row: string): boolean {
  return Array.from(row.matchAll(/\.\p{L}+(?=[.-][\p{L}\p{Nd}])/gu)).some(({ 0: ending, index }) => (
    isEnding(ending) && /\.\p{L}/u.test(row.slice(index + ending.length + 1))
  ));
}

/** `ending` has its point, such as `.com`. */
function isEnding(ending: string): boolean {
  return ENDINGS.has(ending.slice(1).toLowerCase());
}

/** One of `/ : ? #` stands here, and a slash here or later in the piece. */
function isBeforeSlash(place: number, { lastSlash }: Piece, text: string): boolean {
  return lastSlash >= place && '/:?#'.includes(text.charAt(place));
}

/**
 * A link has a path if its piece goes on after the address. Then it goes to the next space, tab or line break, also over a
 * comma or a bracket (W3). `https://` or `www.` alone is no link.
 */
function endOfLink(start: number, piece: Piece, text: string): number | undefined {
  const http = firstMatch(text.slice(start, start + 'https://'.length), HTTP);
  const addressStart = start + http.length;
  const rest = text.slice(addressStart);
  const address = firstMatch(rest, /^[\p{L}\p{Nd}.-]*/u);
  const hasPath = addressStart + address.length < piece.end;
  // At its end, only a letter, a digit or a slash belongs to it.
  const link = firstMatch(hasPath ? firstMatch(rest, /^\S*/) : address, /^.*[\p{L}\p{Nd}/]/u);
  if (ONLY_BEGINNING.test(text.slice(start, addressStart + link.length))) return undefined;

  const lastEnding = hasPath ? undefined : lengthToLastEnding(address);
  return addressStart + (lastEnding ?? endBeforeWord(link));
}

/** W2. It is undefined if the address has none of the four endings. Then all of the address counts. */
function lengthToLastEnding(address: string): number | undefined {
  const last = Array.from(address.matchAll(LAST_ENDING)).at(-1);
  return last === undefined ? undefined : last.index + last[0].length;
}

/** Without the deciding words at the start (W4), and then without the half of a date, a time or an amount (W6). */
function startOfAddress(text: string, { start, end }: Span): number {
  const first = start + lengthOfWordsAtStart(text.slice(start, end));
  if (!/\d[,:/]$/.test(text.slice(Math.max(0, first - 2), first))) return first;
  return first + firstMatch(text.slice(first, end), /^(?:\d{1,2}|20[23]\d)(?!\d)[._%+-]*/).length;
}

/**
 * The deciding words at the start of an address, with the signs after them. The next word must not be an ending, because
 * all of `vai.com.br` is a link. The name of an email can also be only one deciding word.
 */
function lengthOfWordsAtStart(address: string): number {
  let length = 0;
  for (const word of findWords(address)) {
    const [, signs, next = ''] = /^([._%+-]+|$)([\p{L}\p{Nd}]*)/u.exec(address.slice(word.end)) ?? [];
    if (word.start !== length || signs === undefined || !isDecidingWord(word) || ENDINGS.has(next.toLowerCase())) break;
    length = word.end + signs.length;
  }
  return length;
}

function withoutWordsAtEnd(text: string, { start, end }: Span): Span {
  return { start, end: start + endBeforeWord(text.slice(start, end)) };
}

/** The length of the value without the deciding words at its end and the signs before them (W4). Something of it is always left. */
export function endBeforeWord(value: string): number {
  let end = value.length;
  for (const word of findWords(value).reverse()) {
    const before = value.slice(0, word.start);
    const touchesWord = /[\p{L}\p{Nd}]$/u.test(before.slice(-2));
    if (word.end !== end || !isDecidingWord(word) || touchesWord || !/[\p{L}\p{Nd}]/u.test(before)) break;
    end = trimEnd(before, SIGNS_BEFORE_WORD).length;
  }
  return end;
}

/**
 * The place in the text where the value ends, so that it takes no half of a date, a time or an amount (W6). Before `,50`,
 * the value `@maria.silva.1.640` ends after `silva`.
 */
export function endBeforeHalf(text: string, start: number, end: number): number {
  if (!/^[,:/]\d/.test(text.slice(end, end + 2))) return end;
  const half = text.slice(start, end).search(/[._-](?:\d{1,3}|\d{1,3}\.\d{3})$/);
  return half === -1 ? end : start + half;
}

function isDecidingWord({ plain }: Word): boolean {
  return DECIDING_WORDS.has(plain) || BEGINNINGS_OF_DECIDING_WORDS.some((beginning) => plain.startsWith(beginning));
}

export function findRandomKeys(text: string): Span[] {
  return findAll(text, RANDOM_KEY);
}

/** In one piece, it needs the right check digits. Otherwise `#DESAFIOVERAO26` would be a CNPJ. */
export function findCnpjWithLetters(text: string): Span[] {
  const inOnePiece = findAll(text, CNPJ_IN_ONE_PIECE).filter(({ start, end }) => hasRightCheckDigits(text.slice(start, end)));
  return [...findAll(text, CNPJ_WITH_SIGNS), ...inOnePiece];
}

function findAll(text: string, pattern: RegExp): Span[] {
  return Array.from(text.matchAll(pattern), ({ 0: found, index: start }) => ({ start, end: start + found.length }));
}

/** What the pattern finds first, or an empty text. */
function firstMatch(text: string, pattern: RegExp): string {
  return pattern.exec(text)?.[0] ?? '';
}

function hasRightCheckDigits(cnpj: string): boolean {
  const start = cnpj.slice(0, -2).toUpperCase();
  const withFirst = start + checkDigit(start);
  return cnpj.toUpperCase() === withFirst + checkDigit(withFirst);
}

/** The weights go from 2 to 9, from right to left, and then start at 2 again. */
function checkDigit(characters: string): string {
  const values = Array.from(characters, (character) => character.charCodeAt(0) - 48).reverse();
  const sum = values.reduce((before, value, index) => before + value * (2 + (index % 8)), 0);
  const remainder = sum % 11;
  return String(remainder < 2 ? 0 : 11 - remainder);
}
