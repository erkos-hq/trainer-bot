// Everything with a fixed format that is not only a number: "copia e cola" codes, links, emails, random Pix keys and a
// CNPJ with letters. Capital and small letters make no difference in this file.
import { toSet, trimEnd, trimStart, type Span } from './text.ts';

const PIX_CODE_START = '000201';
/** Where the end of a code starts. The four characters after 6304 are not part of the match, because they can be the next 6304. */
const PIX_CODE_END = /6304(?=[\da-f]{4})/gi;
const PIX_CODE_END_LENGTH = 8;
/** A code without its end is still a code if it names the Pix system. */
const PIX_SYSTEM = /br\.gov\.bcb\.pix/i;

const PIECE = /[\p{L}\p{Nd}.:/?#@!$&'*+=%_~-]+/gu;
const SIGNS_AROUND = ".:!?'*_~";
/** The endings of an address that is a link only with a slash. */
const ENDINGS = toSet(`
  com, net, org, br, me, app, io, co, ly, gl, be, tv, link, site, online, page, info, dev, store, shop, club, fit, pro,
  bio, ee, to, gg, us, pt
`);

const RANDOM_KEY = /[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}/gi;

const CNPJ_WITH_SIGNS = /(?<![\p{L}\p{Nd}])[\da-z]{2}\.[\da-z]{3}\.[\da-z]{3}\/[\da-z]{4}-?\d{2}(?![\p{L}\p{Nd}])/giu;
const CNPJ_IN_ONE_PIECE = /(?<![\p{L}\p{Nd}])[\da-z]{12}\d{2}(?![\p{L}\p{Nd}])/giu;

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
    return first !== -1 && PIX_SYSTEM.test(line.slice(first)) ? [{ start: start + first, end }] : [];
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

/** Links and emails, without the signs around them. */
export function findAddresses(text: string): Span[] {
  return Array.from(text.matchAll(PIECE)).flatMap(({ 0: piece, index }) => {
    const trimmed = trimEnd(piece, SIGNS_AROUND);
    const end = index + trimmed.length;
    const address = withoutTextBefore(trimStart(trimmed, SIGNS_AROUND));
    return isLink(address) || isEmail(address) ? [{ start: end - address.length, end }] : [];
  });
}

/** `chave:pix:ana@example.com` has the email after the last colon, but the colon in `www.exemplo.com:8080` belongs to the link. */
function withoutTextBefore(piece: string): string {
  const link = piece.search(/https?:\/\//i);
  if (link !== -1) return piece.slice(link);
  const [before = ''] = piece.split(/[./@]/, 1);
  return piece.slice(before.lastIndexOf(':') + 1);
}

function isLink(address: string): boolean {
  if (/^(?:https?:\/\/|www\.)./i.test(address)) return true;
  const [host = ''] = address.split(/[/:?#]/, 1);
  const ending = endingOf(host);
  return ending === 'br' || (address.includes('/') && ENDINGS.has(ending));
}

function isEmail(address: string): boolean {
  const [name = '', host = '', ...more] = address.split('@');
  return more.length === 0 && /^[\p{L}\p{Nd}._%+-]+$/u.test(name) && endingOf(host) !== '';
}

/** The letters after the last point, in small letters. It is empty if this is not an address, such as `102.5kg`. */
function endingOf(host: string): string {
  const point = host.lastIndexOf('.');
  const ending = host.slice(point + 1);
  return point > 0 && /^[\p{L}\p{Nd}.-]+$/u.test(host) && /^\p{L}+$/u.test(ending) ? ending.toLowerCase() : '';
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
