// Everything that knows people: the names in a message, and the check of the list of people. R1 to R6 are rules under
// "What may be registered" in design 0026, and W4 to W6 are under "Where a link, an email or a username begins and ends".
import { endBeforeHalf, endBeforeWord } from './addresses.ts';
import { BODY_PARTS } from './health-details.ts';
import { APOSTROPHE, findNameWords, findWords, fold, makeUniform, toSet, trimEnd, type Mark, type Span, type Word } from './text.ts';

// The five lists are copied from "Word lists" in design 0026. They are changed there first.

/** They are a name only if they are written like the registered one, see `isWrittenLike`. So are the body parts. */
const VERY_COMMON_WORDS = toSet(`
  a, e, o, as, os, ai, aí, bem, boa, bom, cá, ce, cê, com, da, dá, das, de, dê, dei, deu, di, dia, dias, diz, do, dó,
  dos, ela, ele, em, eu, fé, fez, foi, fui, gente, há, hj, ia, ir, já, la, lá, lê, ler, li, mas, má, me, meu, mi, mim,
  na, nas, né, no, nó, nos, nós, num, oi, ou, pai, mãe, pra, pro, que, quem, sá, sai, se, sé, sei, sem, ser, si, sim,
  so, só, sou, ta, tá, tão, te, tê, tem, ter, teu, tô, tu, um, uma, vai, vão, vem, ver, vi, via, vir, viu, vô, vó, vou,
  janeiro, fevereiro, março, marco, abril, maio, junho, julho, agosto, setembro, outubro, novembro, dezembro, segunda,
  terça, quarta, quinta, sexta, sábado, domingo, domingos, dores, feira, naum, rs, kg, km, cm, min, hs, hr, ok, vc, tb,
  pq, kk, bj, pg, seg, qua, qui, sex, sab, dom, jan, fev, mar, abr, mai, jun, jul, ago, set, out, nov, dez, dois, duas,
  três, quatro, cinco, seis, sete, oito, nove, mil, seu, sua, vê, vá, ti, faria, farias, vale, ao, ei, eh, ah, oh, ih,
  ué, pô, ae, oq, td, mt, pf
`);

/** Alone, they never give the code name. They are in the list above too. */
const SHORT_FORMS = toSet('rs, pg, kg, km, cm, min, hs, hr');

/** They can decide if a class is charged, so a nickname with one of them is refused (R2). */
const NOT_IN_A_NICKNAME = toSet(`
  não, nem, nunca, num, naum, sim, hoje, hj, amanhã, ontem, vou, vai, segunda, terça, quarta, quinta, sexta, sábado,
  domingo
`);

/** Many people have them, and they do not look like the name. */
const USUAL_NICKNAMES = toSet(`
  bia, biazinha, dudu, duda, dudinha, zé, zeca, zezé, zezinho, zequinha, juca, chico, chica, chicão, chiquinho,
  chiquinha, beto, betinho, betão, guto, cadu, biel, celo, edinho, vitinho, vitão, luquinhas, tetê, lili, lulu, juju,
  jô, lu, ju, gi, gu, gigi, fefê, kiko, cacá, kaká, dedé, deia, binho, babi, nana, jão
`);

/** For students from other groups, they are a name only with a capital letter. */
const ORDINARY_WORDS = toSet(`
  alegria, alemão, amada, amor, anjo, aurora, baiano, baixinho, bárbara, bela, belo, bento, branca, branco, cândida,
  careca, carioca, celeste, clara, claro, coelho, cristal, divina, esperança, estrela, feliz, filho, fiel, flor, fofa,
  franco, gata, gato, gaúcho, gigante, glória, gordo, graça, grande, guerreira, íris, jade, jasmim, japa, júnior, justo,
  leão, linda, lindo, loira, loiro, lua, luz, magrão, margarida, marina, mel, mineiro, morena, moreno, natal, neto, paz,
  pequena, penha, pérola, pilar, preta, preto, primo, prima, professor, rosa, rubi, safira, salvador, santa, santo,
  serena, sereno, socorro, sol, valente, violeta, vitória, vida, alma
`);

/** Refused in every name and nickname (R2). Such a person could not be told apart from a code name, or from the bot. */
const NOT_ALLOWED = toSet('aluno, aluna, treinador, treinadora, bot');

/** The form of a username in Telegram (R4). */
const ALLOWED_USERNAME = /^@[A-Za-z]\w*$/;

const HIDDEN = '[removido]';

/** The places of the two rules in the list under "How the rules work together". For a name, see `rankOfName`. */
const USERNAME_RANK = 2;
const NAME_RANK = 5;

const USERNAME = /(?<![\p{L}\p{Nd}])@_*\p{L}[\p{L}\p{M}\p{Nd}_.]*/gu;

export interface Student { number: number; name: string; nicknames: readonly string[] }
export interface Trainer { name: string; nicknames: readonly string[] }

/** Where a text of the list of people stands. */
interface Place {
  /** null for the trainer. */
  student: number | null;
  what: 'name' | 'nickname' | 'username';
  /** The index in the list `nicknames`. null for the name. */
  place: number | null;
}
type Reason = 'empty' | 'sign' | 'one letter' | 'word' | 'username' | 'bot';

/** Something may not be registered. It says where it stands, and never what it is, because an error can end in a log. */
export class RefusedError extends Error {
  override readonly name = 'RefusedError';
  readonly student: number | null;
  readonly what: Place['what'];
  readonly place: number | null;
  readonly reason: Reason;

  constructor({ student, what, place }: Place, reason: Reason) {
    const who = student === null ? 'the trainer' : `student ${String(student)}`;
    const where = place === null ? 'name' : `nicknames[${String(place)}]`;
    super(`${who}: ${where} is refused, reason: ${reason}`);
    this.student = student;
    this.what = what;
    this.place = place;
    this.reason = reason;
  }
}

/** The place of a name in the message. */
interface FoundName extends Span {
  /** How many words it has. */
  count: number;
  /** Its first word in the list of people. */
  registered: Word;
}

export interface Person {
  /** Aluno7, or Treinador. */
  code: string;
  /** In this chat. `createPeople` writes true, and `clean` sets it in its own list. */
  here: boolean;
  /** null for the trainer. */
  student: Student | null;
  name: readonly Word[];
  /** The words of each nickname, without the usernames. */
  nicknames: readonly (readonly Word[])[];
  /** Without the @, in the form of `fold`. */
  usernames: readonly string[];
}

export const TRAINER = 'Treinador';

/** Aluno7 for 7. */
export function codeName(studentNumber: number): string {
  return `Aluno${String(studentNumber)}`;
}

/**
 * The trainer, and then the students in the order of the list. The first text that may not be registered is an error, and
 * nothing is corrected. An error has the number of the student and never the name. `bot` is the username of the bot.
 */
export function createPeople(trainer: Trainer, students: readonly Student[], bot: string): Person[] {
  checkNumbers(students.map(({ number }) => number));
  return [
    createPerson(TRAINER, trainer, null, bot),
    ...students.map((student) => createPerson(codeName(student.number), student, student, bot)),
  ];
}

function checkNumbers(numbers: readonly number[]): void {
  for (const [index, number] of numbers.entries()) {
    if (!Number.isInteger(number) || number <= 0) {
      throw new Error(`a student has the number ${String(number)}, which is not a whole number above zero`);
    }
    if (numbers.indexOf(number) !== index) throw new Error(`two students have the number ${String(number)}`);
  }
}

/** Checks the name first, and then the nicknames and usernames in their order (R5). */
function createPerson(code: string, registered: Trainer, student: Student | null, bot: string): Person {
  const number = student?.number ?? null;
  const name = readName(registered.name, { student: number, what: 'name', place: null });
  const nicknames: Word[][] = [];
  const usernames: string[] = [];
  for (const [place, text] of registered.nicknames.entries()) {
    if (text.startsWith('@')) {
      usernames.push(readUsername(text, bot, { student: number, what: 'username', place }));
    } else {
      nicknames.push(readName(text, { student: number, what: 'nickname', place }));
    }
  }
  return { code, here: true, student, name, nicknames, usernames };
}

/** The words of a name or a nickname. The first letter counts as a capital, also if somebody registered `vi`. */
function readName(registered: string, place: Place): Word[] {
  const text = makeUniform(registered);
  const words = findNameWords(text);
  const reason = whyNotName(text, words, place.what === 'nickname');
  if (reason !== undefined) throw new RefusedError(place, reason);
  return words.map((word, index) => (index === 0 ? { ...word, raw: withCapital(word.raw) } : word));
}

/** R1 and R2. The search looks for the same words, so it can find everything that is allowed. */
function whyNotName(text: string, words: readonly Word[], isNickname: boolean): Reason | undefined {
  if (text === '') return 'empty';
  if (!isOnlyWords(text, words)) return 'sign';
  if (words.some((word, index) => !hasTwoLetters(word) && (isNickname || !isLinkingE(words, index)))) return 'one letter';
  // Also without the apostrophes, because `D'Treinador` has the word `Treinador` for every other rule.
  const isRefused = [...words, ...findWords(text)].some(({ plain }) => NOT_ALLOWED.has(plain) || (isNickname && NOT_IN_A_NICKNAME.has(plain)));
  return isRefused ? 'word' : undefined;
}

/** Nothing stands before the first and after the last word, and only spaces or dashes stand between two of them. */
function isOnlyWords(text: string, words: readonly Word[]): boolean {
  return words.at(0)?.start === 0 && words.at(-1)?.end === text.length && words.slice(1).every(({ joined }) => joined);
}

function hasTwoLetters({ plain }: Word): boolean {
  return Array.from(plain).length > 1;
}

/** The `e` between two other words, as in `Ana Coutinho e Silva`. */
function isLinkingE(words: readonly Word[], index: number): boolean {
  return index > 0 && index < words.length - 1 && words.at(index)?.raw.toLowerCase() === 'e';
}

/** R4. It is checked as it was typed. The result has no @, and the form of `fold`. */
function readUsername(registered: string, bot: string, place: Place): string {
  if (!ALLOWED_USERNAME.test(registered)) throw new RefusedError(place, 'username');
  const username = fold(registered.slice(1));
  if (username === fold(bot)) throw new RefusedError(place, 'bot');
  return username;
}

function withCapital(text: string): string {
  return text.replace(/^\p{L}/u, (letter) => letter.toUpperCase());
}

/** The first name, or the full name if somebody else has the same first name. */
export function nameToSave(person: Person, people: readonly Person[], fullName: string): string {
  const [first] = person.name;
  const isShared = people.some((other) => other !== person && other.name.at(0)?.plain === first?.plain);
  return first === undefined || isShared ? fullName : first.raw;
}

/** `words` comes from `findNameWords` or from `findWords`. `clean` needs both, and `mergeMarks` decides between them. */
export function findNames(people: readonly Person[], words: readonly Word[], text: string): Mark[] {
  const marks: Mark[] = [];
  let next = 0;
  for (const [index, word] of words.entries()) {
    if (index < next) continue;
    const found = findLongest(people, (person) => countingNames(person, words, index, text));
    if (found === undefined) continue;

    const { start, end, count, here } = found;
    marks.push(markPeople({ start, end }, rankOfName(count), here, count > 1 || !canBeOnlyWord(word, text)));
    next = index + count;
  }
  return marks;
}

/** Of two names that overlap, the one with more words wins. It is always between the places 5 and 6. */
function rankOfName(count: number): number {
  return NAME_RANK + 1 / (count + 1);
}

/** Although it is written like the name of a person of this chat, as in `paguei RS 500` or `Vi a mensagem`. */
function canBeOnlyWord(word: Word, text: string): boolean {
  return SHORT_FORMS.has(word.plain) || (isVeryCommon(word) && startsSentence(text, word.start));
}

/**
 * The order counts: the bot, a registered username, a name, and then a username that nobody has registered. `searches` has
 * the words for each search for names, in the order of `clean`.
 */
export function findUsernames(people: readonly Person[], searches: readonly (readonly Word[])[], text: string, bot: string): Mark[] {
  const foldedBot = fold(bot);
  const registered = new Set([foldedBot, ...people.flatMap(({ usernames }) => usernames)]);
  const withoutUsername = people.filter(({ here, usernames }) => here && usernames.length === 0);
  const indexed = searches.map((words) => ({ words, starts: new Map(words.map(({ start }, index) => [start, index])) }));

  return Array.from(text.matchAll(USERNAME), ({ 0: found, index: start }) => {
    const span = { start, end: endOfUsername(text, { start, end: start + found.length }, registered) };
    const username = fold(text.slice(start + 1, span.end));
    if (username === foldedBot) return { ...span, rank: USERNAME_RANK, to: 'bot' };

    // If the owner is in another group, it is nobody of this chat, although somebody here can have this first name.
    const owners = people.filter(({ usernames }) => usernames.includes(username));
    if (owners.length > 0) return markPeople(span, USERNAME_RANK, owners.filter(({ here }) => here));

    return findNameAfterAt(people, indexed, span) ?? markPeople(span, USERNAME_RANK, withoutUsername, false);
  });
}

/** A registered username ends at its first point (W5). Any other one leaves the half of a date (W6) and deciding words (W4). */
function endOfUsername(text: string, { start, end }: Span, registered: ReadonlySet<string>): number {
  const [first = ''] = text.slice(start, end).split('.', 1);
  if (registered.has(fold(first.slice(1)))) return start + first.length;
  return start + endBeforeWord(trimEnd(text.slice(start, endBeforeHalf(text, start, end)), '.'));
}

/**
 * The word after the @ has to be the whole username: `@Ana Lima` is a name, but not `@ana_costa`. A name of one word counts
 * in any spelling here, also from another group. The longest name of all searches wins, as without the @. With the same
 * number of words, the first search counts.
 */
function findNameAfterAt(
  people: readonly Person[],
  searches: readonly { words: readonly Word[]; starts: ReadonlyMap<number, number> }[],
  { start, end }: Span,
): Mark | undefined {
  const [longest] = searches
    .map(({ words, starts }) => {
      const first = starts.get(start + 1);
      if (first === undefined || words.at(first)?.end !== end) return undefined;
      return findLongest(people, (person) => namesOf(person, words, first));
    })
    .filter((found) => found !== undefined)
    .toSorted((one, other) => other.count - one.count);
  return longest && markPeople({ start, end: longest.end }, USERNAME_RANK, longest.here);
}

/** One person gives the code name. Nobody, several people, or a text that may not be their name give [removido]. */
function markPeople(span: Span, rank: number, here: readonly Person[], isName = true): Mark {
  const possible = here.map(({ code }) => code);
  const [code] = possible;
  return code !== undefined && possible.length === 1 && isName
    ? { ...span, rank, to: code }
    : { ...span, rank, to: HIDDEN, possible };
}

/** The name with the most words, and the people of this chat who have it. It is nothing if nobody has a name here. */
function findLongest(people: readonly Person[], namesHere: (person: Person) => FoundName[]): FoundName & { here: Person[] } | undefined {
  const found = people.flatMap((person) => namesHere(person).map((name) => ({ name, person })));
  const longest = found.toSorted((one, other) => other.name.count - one.name.count).at(0);
  if (longest === undefined) return undefined;
  // A set, because a nickname can be the same as the first name.
  const owners = new Set(found.filter(({ name }) => name.count === longest.name.count).map(({ person }) => person));
  return { ...longest.name, here: [...owners].filter(({ here }) => here) };
}

/** Like `namesOf`, but without the names of one word that are only a word here. */
function countingNames(person: Person, words: readonly Word[], index: number, text: string): FoundName[] {
  const word = words.at(index);
  return namesOf(person, words, index)
    .filter(({ count, registered }) => count > 1 || (word !== undefined && countsAlone(word, registered, person, text)));
}

function countsAlone(word: Word, registered: Word, { here, name }: Person, text: string): boolean {
  if (isVeryCommon(word) && !isWrittenLike(word, registered)) return false;
  return here || countsFromOtherGroup(word, isClearlyName(registered, name), text);
}

/** See "Names from other groups" in design 0026. An unclear word stays, because it can be a cancellation, as in `hoje falto`. */
function countsFromOtherGroup(word: Word, isClear: boolean, text: string): boolean {
  if (SHORT_FORMS.has(word.plain)) return false;
  if (isVeryCommon(word)) return !startsSentence(text, word.start);
  if (isClear) return hasCapital(word) || !ORDINARY_WORDS.has(word.plain);
  return hasCapital(word) && !startsSentence(text, word.start);
}

/** It is the first name, or a nickname that looks like the name, such as `Carlinhos` for José Carlos, or a usual one. */
function isClearlyName({ plain }: Word, name: readonly Word[]): boolean {
  const first = name.at(0)?.plain ?? '';
  if (plain === first || USUAL_NICKNAMES.has(plain)) return true;
  if (plain.length < 3) return false;
  // `Aninha` for Ana, and `Evinha` for Eva.
  const looksLikeShortName = first.length === 3 && plain.startsWith(first.slice(0, 2));
  return looksLikeShortName || name.some((part) => part.plain.includes(plain.slice(0, 3)));
}

function isVeryCommon({ plain }: Word): boolean {
  return VERY_COMMON_WORDS.has(plain) || BODY_PARTS.has(plain);
}

/** Exactly like the name, or with one capital letter and small letters after it. Accents count, so `De` is not like `Dê`. */
function isWrittenLike({ raw }: Word, registered: Word): boolean {
  return raw === registered.raw || raw === withCapital(registered.raw.toLowerCase());
}

/** The names of the person that begin with this word: the full name, or a part of it, and the nicknames. */
function namesOf({ name, nicknames }: Person, words: readonly Word[], index: number): FoundName[] {
  return [
    ...placeOf(name, words, index, fullNameLength(name, words, index)),
    ...nicknames.flatMap((nickname) => placeOf(nickname, words, index, nicknameLength(nickname, words, index))),
  ];
}

/** The place of the first `count` words from this one on. */
function placeOf(name: readonly Word[], words: readonly Word[], index: number, count: number): FoundName[] {
  const [first, last, registered] = [words.at(index), words.at(index + count - 1), name.at(0)];
  if (count === 0 || first === undefined || last === undefined || registered === undefined) return [];
  return [{ start: first.start, end: last.end, count, registered }];
}

/** The first name, and then other parts of the name in any order, each at most once. */
function fullNameLength(name: readonly Word[], words: readonly Word[], index: number): number {
  const [firstWord, ...following] = words.slice(index, index + name.length);
  const [firstName, ...parts] = name;
  if (firstWord === undefined || firstName === undefined || !fits(firstWord, firstName)) return 0;

  let length = 1;
  for (const [place, word] of following.entries()) {
    const found = parts.findIndex((part) => fits(word, part));
    if (!word.joined || found === -1) break;
    parts.splice(found, 1);
    // If another part follows a word such as `da` in small letters, that part counts it too.
    if (canBeLast(word)) length = place + 2;
  }
  return length;
}

/** All words of a nickname have to be there. */
function nicknameLength(nickname: readonly Word[], words: readonly Word[], index: number): number {
  const isHere = nickname.every((name, place) => {
    const word = words.at(index + place);
    return word !== undefined && fits(word, name) && (place === 0 || word.joined);
  });
  const last = words.at(index + nickname.length - 1);
  const isWhole = isHere && (nickname.length === 1 || (last !== undefined && canBeLast(last)));
  return isWhole ? nickname.length : 0;
}

/** For the last word of a longer name: in `a Ana dias 22 e 24 não vem`, `dias` is no surname. */
function canBeLast(word: Word): boolean {
  return hasCapital(word) || !isVeryCommon(word);
}

/** `conceicao` fits Conceição, but `março` does not fit Marco. `Dangelo` fits D'Angelo, but `d'Ana` does not fit Dana. */
function fits(word: Word, name: Word): boolean {
  const isSame = word.folded === name.folded || word.folded === name.plain;
  return isSame && (!APOSTROPHE.test(word.raw) || APOSTROPHE.test(name.raw));
}

function hasCapital({ raw }: Word): boolean {
  return /^\p{Lu}/u.test(raw);
}

/**
 * Nothing stands before the word in its line, apart from spaces and dashes, or something that does not go on with a
 * sentence, such as a full stop or the smiley `:)`.
 */
function startsSentence(text: string, start: number): boolean {
  const before = text.slice(0, start);
  const beforeDashes = trimEnd(before, ' -');
  if (beforeDashes === '' || beforeDashes.endsWith('\n')) return true;
  return !/[\p{L}\p{Nd},;\-/&]$/u.test(trimEnd(before, ' ').slice(-2));
}
