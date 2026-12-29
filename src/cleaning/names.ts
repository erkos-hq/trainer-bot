// Everything that knows people: the names in a message, and the check of the list of people. W4 to W6 are rules under
// "Where a link, an email or a username begins and ends" in design 0026.
import { endBeforeHalf, endBeforeWord } from './addresses.ts';
import { findWords, fold, makeUniform, toSet, trimEnd, type Mark, type Span, type Word } from './text.ts';

// The two lists are copied from "Word lists" in design 0026. They are changed there first.

/** They are a name only if they are written exactly like the registered one. */
const VERY_COMMON_WORDS = toSet(`
  a, e, o, as, os, ai, aí, bem, boa, bom, cá, ce, cê, com, da, dá, das, de, dê, dei, deu, di, dia, dias, diz, do, dó, dos,
  ela, ele, em, eu, fé, fez, foi, fui, gente, há, hj, ia, ir, já, la, lá, lê, ler, li, mas, má, me, meu, mi, mim, na, nas,
  né, no, nó, nos, nós, num, oi, ou, pai, mãe, pra, pro, que, quem, sá, sai, se, sé, sei, sem, ser, si, sim, so, só, sou,
  ta, tá, tão, te, tê, tem, ter, teu, tô, tu, um, uma, vai, vão, vem, ver, vi, via, vir, viu, vô, vó, vou, janeiro,
  fevereiro, março, marco, abril, maio, junho, julho, agosto, setembro, outubro, novembro, dezembro, segunda, terça,
  quarta, quinta, sexta, sábado, domingo, domingos, dores
`);

/** For students from other groups, they are a name only with a capital letter. */
const ORDINARY_WORDS = toSet(`
  alegria, alemão, amada, amor, anjo, aurora, baiano, baixinho, bárbara, bela, belo, bento, branca, branco, cândida,
  careca, carioca, celeste, clara, claro, coelho, cristal, divina, esperança, estrela, feliz, filho, fiel, flor, fofa,
  franco, gata, gato, gaúcho, gigante, glória, gordo, graça, grande, guerreira, íris, jade, jasmim, japa, júnior, justo,
  leão, linda, lindo, loira, loiro, lua, luz, magrão, margarida, marina, mel, mineiro, morena, moreno, natal, neto, paz,
  pequena, penha, pérola, pilar, preta, preto, primo, prima, professor, rosa, rubi, safira, salvador, santa, santo,
  serena, sereno, socorro, sol, valente, violeta, vitória
`);

/** A student with such a nickname could not be told apart from a code name, or from the bot. */
const NOT_ALLOWED = toSet('aluno, aluna, treinador, bot');

const HIDDEN = '[removido]';

/** The places of the two rules in the list under "How the rules work together". */
const USERNAME_RANK = 2;
const NAME_RANK = 5;

const USERNAME = /(?<![\p{L}\p{Nd}])@_*\p{L}[\p{L}\p{M}\p{Nd}_.]*/gu;

export interface Student { number: number; name: string; nicknames: readonly string[] }
export interface Trainer { name: string; nicknames: readonly string[] }

export interface Person {
  /** Aluno7, or Treinador. */
  code: string;
  /** In this chat. `createPeople` writes true, and `clean` sets it in its own list. */
  here: boolean;
  /** null for the trainer. */
  student: Student | null;
  name: readonly Word[];
  /** Without the usernames. */
  nicknames: readonly (readonly Word[])[];
  /** Without the @, in the form of `fold`. */
  usernames: readonly string[];
}

export const TRAINER = 'Treinador';

/** Aluno7 for 7. */
export function codeName(studentNumber: number): string {
  return `Aluno${String(studentNumber)}`;
}

/** The trainer, and then the students in the order of the list. An error has the number of the student and never the name. */
export function createPeople(trainer: Trainer, students: readonly Student[]): Person[] {
  checkNumbers(students.map(({ number }) => number));
  return [
    createPerson('the trainer', TRAINER, trainer, null),
    ...students.map((student) => createPerson(`student ${String(student.number)}`, codeName(student.number), student, student)),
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

/** `who` stands for the person in an error. */
function createPerson(who: string, code: string, registered: Trainer, student: Student | null): Person {
  const name = findWords(makeUniform(registered.name));
  if (name.length === 0) throw new Error(`${who} has no name`);

  const nicknames = registered.nicknames.map(makeUniform).map((text) => ({ text, words: findWords(text), isUsername: text.startsWith('@') }));
  if (nicknames.some(({ words }) => words.length === 0)) throw new Error(`${who} has a nickname without a letter`);
  if (student !== null && nicknames.some(({ words }) => isNotAllowed(words))) throw new Error(`${who} has a nickname that is not allowed`);

  return {
    code,
    here: true,
    student,
    name,
    nicknames: nicknames.filter(({ isUsername }) => !isUsername).map(({ words }) => words),
    usernames: nicknames.filter(({ isUsername }) => isUsername).map(({ text }) => fold(text.slice(1))),
  };
}

function isNotAllowed(nickname: readonly Word[]): boolean {
  return nickname.length === 1 && nickname.every(({ plain }) => NOT_ALLOWED.has(plain));
}

/** The first name, or the full name if somebody else has the same first name. */
export function nameToSave(person: Person, people: readonly Person[], fullName: string): string {
  const [first] = person.name;
  const isShared = people.some((other) => other !== person && other.name.at(0)?.plain === first?.plain);
  return first === undefined || isShared ? fullName : first.raw;
}

export function findNames(people: readonly Person[], words: readonly Word[], text: string): Mark[] {
  const marks: Mark[] = [];
  let next = 0;
  for (const [index, word] of words.entries()) {
    if (index < next) continue;
    const { length, here } = findLongest(people, (person) => countingLength(person, words, index));
    if (length === 0) continue;

    const canBeWord = length === 1 && VERY_COMMON_WORDS.has(word.plain) && startsSentence(text, word.start);
    marks.push(markPeople({ start: word.start, end: endOfName(words, index, length) }, NAME_RANK, here, !canBeWord));
    next = index + length;
  }
  return marks;
}

/** The order counts: the bot, a registered username, a name, and then a username that nobody has registered. */
export function findUsernames(people: readonly Person[], words: readonly Word[], text: string, bot: string): Mark[] {
  const foldedBot = fold(bot);
  const registered = new Set([foldedBot, ...people.flatMap(({ usernames }) => usernames)]);
  const withoutUsername = people.filter(({ here, usernames }) => here && usernames.length === 0);
  const wordStarts = new Map(words.map(({ start }, index) => [start, index]));

  return Array.from(text.matchAll(USERNAME), ({ 0: found, index: start }) => {
    const span = { start, end: endOfUsername(text, { start, end: start + found.length }, registered) };
    const username = fold(text.slice(start + 1, span.end));
    if (username === foldedBot) return { ...span, rank: USERNAME_RANK, to: 'bot' };

    // If the owner is in another group, it is nobody of this chat, although somebody here can have this first name.
    const owners = people.filter(({ usernames }) => usernames.includes(username));
    if (owners.length > 0) return markPeople(span, USERNAME_RANK, owners.filter(({ here }) => here));

    return findNameAfterAt(people, words, wordStarts.get(start + 1), span) ?? markPeople(span, USERNAME_RANK, withoutUsername, false);
  });
}

/** A registered username ends at its first point (W5). Any other one leaves the half of a date (W6) and deciding words (W4). */
function endOfUsername(text: string, { start, end }: Span, registered: ReadonlySet<string>): number {
  const [first = ''] = text.slice(start, end).split('.', 1);
  if (registered.has(fold(first.slice(1)))) return start + first.length;
  return start + endBeforeWord(trimEnd(text.slice(start, endBeforeHalf(text, start, end)), '.'));
}

/** `first` is the word after the @. The whole username has to be this word: `@Ana Lima` is a name, but not `@ana_costa`. */
function findNameAfterAt(people: readonly Person[], words: readonly Word[], first: number | undefined, { start, end }: Span): Mark | undefined {
  if (first === undefined || words.at(first)?.end !== end) return undefined;
  const { length, here } = findLongest(people, (person) => nameLength(person, words, first));
  return length === 0 ? undefined : markPeople({ start, end: endOfName(words, first, length) }, USERNAME_RANK, here);
}

/** One person gives the code name. Nobody, several people, or a text that may not be their name give [removido]. */
function markPeople(span: Span, rank: number, here: readonly Person[], isName = true): Mark {
  const possible = here.map(({ code }) => code);
  const [code] = possible;
  return code !== undefined && possible.length === 1 && isName
    ? { ...span, rank, to: code }
    : { ...span, rank, to: HIDDEN, possible };
}

/** The number of words in the longest name, and the people of this chat who have it. The length is 0 if nobody has a name here. */
function findLongest(people: readonly Person[], lengthOf: (person: Person) => number): { length: number; here: Person[] } {
  const found = people.map((person) => ({ person, length: lengthOf(person) })).filter(({ length }) => length > 0);
  const longest = Math.max(0, ...found.map(({ length }) => length));
  const here = found.filter(({ person, length }) => person.here && length === longest).map(({ person }) => person);
  return { length: longest, here };
}

function endOfName(words: readonly Word[], index: number, length: number): number {
  return words.at(index + length - 1)?.end ?? 0;
}

/** Like `nameLength`, but without the names of one word that are only a word here. */
function countingLength(person: Person, words: readonly Word[], index: number): number {
  const length = nameLength(person, words, index);
  if (length !== 1) return length;
  const names = [person.name.slice(0, 1), ...person.nicknames.filter((nickname) => nickname.length === 1)].flat();
  const word = words.at(index);
  return word !== undefined && names.some((name) => fits(word, name) && countsAlone(word, name, person.here)) ? 1 : 0;
}

function countsAlone(word: Word, name: Word, here: boolean): boolean {
  if (VERY_COMMON_WORDS.has(word.plain)) return word.raw === name.raw;
  return here || !ORDINARY_WORDS.has(word.plain) || hasCapital(word);
}

/** How many words from this one on are a name of the person. It is the longest one, or 0. */
function nameLength(person: Person, words: readonly Word[], index: number): number {
  return Math.max(fullNameLength(person.name, words, index), ...person.nicknames.map((nickname) => nicknameLength(nickname, words, index)));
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
    // A word such as `da` in small letters counts only if another part follows. Then that part counts it too.
    if (hasCapital(word) || !VERY_COMMON_WORDS.has(word.plain)) length = place + 2;
  }
  return length;
}

/** Between its words stand the same characters as in the registered nickname, or both are joined: `J.P.`, but not `JP` or `J P`. */
function nicknameLength(nickname: readonly Word[], words: readonly Word[], index: number): number {
  const isHere = nickname.every((name, place) => {
    const word = words.at(index + place);
    return word !== undefined && fits(word, name) && (place === 0 || word.before === name.before || (word.joined && name.joined));
  });
  return isHere ? nickname.length : 0;
}

/** `conceicao` fits Conceição, but `março` does not fit Marco. */
function fits(word: Word, name: Word): boolean {
  return word.folded === name.folded || word.folded === name.plain;
}

function hasCapital({ raw }: Word): boolean {
  return /^\p{Lu}/u.test(raw);
}

/** Nothing stands before the word, apart from spaces, or something that does not go on with a sentence. */
function startsSentence(text: string, start: number): boolean {
  const before = trimEnd(text.slice(0, start), ' ');
  return !/[\p{L}\p{Nd},;\-/&)]$/u.test(before.slice(-2));
}
