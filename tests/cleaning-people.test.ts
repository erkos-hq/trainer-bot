// Who is meant in a message: names, hidden people, typed code names, the way back to a person, and failures.
// The rules for health, numbers and addresses have their own tests. So no message in this file has a long number, a link
// or an email. Some have a health word, because a body part can be a nickname, and because a health word can stand next
// to a name. The test of the message that cannot be cleaned has one too, and says why.
import { inspect } from 'node:util';
import * as fc from 'fast-check';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { alreadyCleaned, createCleaning, RefusedError, toReaderChat, type CleanedChat, type Student, type Trainer } from '../src/cleaning/clean.ts';
import { BOT, chat, chatWith, LEO, resultOf, rowsOf, wordsOf } from './spec-0026.ts';

const NOT_REGISTERED = { cleaned: false, reason: 'a student of the chat is not registered' };
const STOPPED = { cleaned: false, reason: 'the cleaning stopped with an error' };

const ANA: Student = { number: 7, name: 'Ana Souza Dias', nicknames: ['Aninha', '@ana_souza'] };
const BRUNO: Student = { number: 8, name: 'Bruno Lima', nicknames: [] };

/**
 * The whole result for this version for Claude. `people` has one entry for each [removido] in it, from left to right:
 * who it can be, or null if it does not stand for a person.
 */
function result(text: string, ...people: (string[] | null)[]) {
  const places = [...text.matchAll(/\[removido\]/g)].map(({ index }) => index);
  if (places.length !== people.length) throw new Error(`this test has to say who each [removido] is in: ${text}`);
  const hiddenPeople = places.flatMap((at, index) => {
    const possible = people.at(index) ?? null;
    return possible === null ? [] : [{ at, possible }];
  });
  return { cleaned: true, text, hiddenPeople };
}

/** The word with its first letter as a capital. */
function capital(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

/** The error that createCleaning throws for this list. */
function errorOf(students: readonly Student[], trainer: Trainer = LEO): Error {
  try {
    createCleaning(trainer, students, BOT);
  } catch (error) {
    if (error instanceof Error) return error;
    throw error;
  }
  throw new Error('createCleaning accepted the list');
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe.each(['The name of a person', 'The name of a student', 'A typed code name'])('the messages of the feature file: %s', (scenario) => {
  it.each(rowsOf(scenario))('$name: $message', (row) => {
    expect(resultOf(row)).toEqual(row);
  });
});

describe('hiddenPeople', () => {
  it('has the place and the code names if a name fits two people of the chat', () => {
    expect(chat('Private').clean('a Ana faltou')).toEqual({
      cleaned: true,
      text: 'a [removido] faltou',
      hiddenPeople: [{ at: 2, possible: ['Aluno7', 'Aluno12'] }],
    });
  });

  it('has one entry for each hidden person, in the order of the text', () => {
    expect(chat('Private').clean('a Ana faltou, @Ana')).toEqual({
      cleaned: true,
      text: 'a [removido] faltou, [removido]',
      hiddenPeople: [
        { at: 2, possible: ['Aluno7', 'Aluno12'] },
        { at: 21, possible: ['Aluno7', 'Aluno12'] },
      ],
    });
  });

  it.each([
    { what: 'a name from another group', message: 'o Bruno cancelou, então começo no horário', claude: 'o [removido] cancelou, então começo no horário' },
    { what: 'a typed code name', message: 'o Aluno2 faltou', claude: 'o [removido] faltou' },
  ])('has an entry without possible people for $what', ({ message, claude }) => {
    expect(chat('Ana').clean(message)).toEqual(result(claude, []));
  });

  it('has no entry for a typed placeholder', () => {
    expect(chat('Ana').clean('hoje [SAUDE] não')).toEqual(result('hoje [removido] não', null));
  });

  it('has no entry for a code name', () => {
    expect(chat('Ana, two Anas').clean('a Ana não vai')).toEqual(result('a Aluno7 não vai'));
  });

  it.each([
    ['a Ana, o Bruno e [foto]', 'a Aluno7, o [removido] e [removido]', [[], null]],
    ['[foto] do Bruno', '[removido] do [removido]', [null, []]],
    ['Ana18h, o Bruno não', 'Aluno7 18h, o [removido] não', [[]]],
  ])('has the places in the version for Claude, and not in the original: %s', (message, claude, people) => {
    expect(chat('Ana').clean(message)).toEqual(result(claude, ...people));
  });

  it('has the trainer and the student if both have this first name', () => {
    const { clean } = chatWith([{ number: 7, name: 'Léo Souza', nicknames: [] }], [7]);
    expect(clean('o Léo faltou')).toEqual(result('o [removido] faltou', ['Treinador', 'Aluno7']));
  });

  it('has only people of this chat', () => {
    const { clean } = chatWith([ANA, { number: 12, name: 'Ana Lima', nicknames: [] }, { number: 20, name: 'Ana Reis', nicknames: [] }], [7, 12]);
    expect(clean('a Ana faltou')).toEqual(result('a [removido] faltou', ['Aluno7', 'Aluno12']));
    expect(clean('a Ana Reis faltou')).toEqual(result('a [removido] faltou', []));
  });

  it('does not depend on the chat that was cleaned before with the same cleaning', () => {
    const { clean } = createCleaning(LEO, [ANA, { number: 12, name: 'Ana Lima', nicknames: [] }], BOT);
    const results = [[7], [12], [7, 12], [], [7]].map((here) => clean('a Ana faltou', here));
    expect(results).toEqual([
      result('a Aluno7 faltou'),
      result('a Aluno12 faltou'),
      result('a [removido] faltou', ['Aluno7', 'Aluno12']),
      result('a [removido] faltou', []),
      result('a Aluno7 faltou'),
    ]);
  });
});

// `Vi` is a nickname of Marco, and also means "I saw". `Marco` is also "I arrange", and `Dê` is also "give".
describe('a very common word that is also a name', () => {
  it.each([
    ['Vi a mensagem, hoje não vou', '[removido] a mensagem, hoje não vou', 'Aluno16'],
    ['tá bom! Marco sexta às 19h', 'tá bom! [removido] sexta às 19h', 'Aluno16'],
    ['👍 Dê não vai', '👍 [removido] não vai', 'Aluno15'],
    ['Vi a aula', '[removido] a aula', 'Aluno16'],
    ['oi!\nVi a aula', 'oi!\n[removido] a aula', 'Aluno16'],
    ['oi\nVi a aula', 'oi\n[removido] a aula', 'Aluno16'],
    ['oi,\nVi a aula', 'oi,\n[removido] a aula', 'Aluno16'],
    ['ok. Vi a aula', 'ok. [removido] a aula', 'Aluno16'],
    ['ok 👍 Vi a aula', 'ok 👍 [removido] a aula', 'Aluno16'],
    ['aviso: Vi a aula', 'aviso: [removido] a aula', 'Aluno16'],
    ['"Vi a aula"', '"[removido] a aula"', 'Aluno16'],
    ['\u201cVi a aula\u201d', '\u201c[removido] a aula\u201d', 'Aluno16'],
    ['bom dia :) Vi a aula', 'bom dia :) [removido] a aula', 'Aluno16'],
    ['(oi) Vi não vai', '(oi) [removido] não vai', 'Aluno16'],
    ['- Vi a aula', '- [removido] a aula', 'Aluno16'],
    ['oi\n -  Vi a aula', 'oi\n -  [removido] a aula', 'Aluno16'],
  ])('is hidden at the start of a sentence, with the person that it can be: %j', (message, claude, possible) => {
    expect(chat('Rosa and Marco').clean(message)).toEqual(result(claude, [possible]));
  });

  it.each([
    ['a Vi não vai', 'a Aluno16 não vai'],
    ['oi, Vi não vai', 'oi, Aluno16 não vai'],
    ['22/12 Vi não vai', '22/12 Aluno16 não vai'],
    ['Rosa/Vi', 'Aluno15/Aluno16'],
    ['Rosa - Vi', 'Aluno15 - Aluno16'],
    ['Rosa & Vi', 'Aluno15 & Aluno16'],
    ['oi;Vi', 'oi;Aluno16'],
  ])('is the name in the middle of a sentence: %s', (message, claude) => {
    expect(chat('Rosa and Marco').clean(message)).toEqual(result(claude));
  });

  it.each(['vi a aula', 'não vi a aula', 'eu marco pra sexta'])('stays if it is not written like the name: %s', (message) => {
    expect(chat('Rosa and Marco').clean(message)).toEqual(result(message));
  });

  it.each([
    ['Marco Pires não vai', 'Aluno16 não vai'],
    ['marco pires não vai', 'Aluno16 não vai'],
    ['o marco pires não vem', 'o Aluno16 não vem'],
  ])('is always the name if another part of the name follows: %s', (message, claude) => {
    expect(chat('Rosa and Marco').clean(message)).toEqual(result(claude));
  });

  it.each([
    ['a Vi não vai', 'a [removido] não vai'],
  ])('is nobody of this chat if the person is in another group: %s', (message, claude) => {
    expect(chat('Ana').clean(message)).toEqual(result(claude, []));
  });

  // R1 refuses a nickname of one letter. R2 refuses some words in a nickname, so they are tested as a first name.
  const words = [...wordsOf('Very common words'), ...wordsOf('Body parts')].filter((word) => word.length > 1);
  const notInNickname = new Set(wordsOf('Not in a nickname'));
  const shortForms = new Set(wordsOf('Short forms next to numbers'));

  it.each(words)('counts only if it is written exactly like the name: %s', (word) => {
    const student: Student = notInNickname.has(word)
      ? { number: 7, name: `${capital(word)} Teste`, nicknames: [] }
      : { number: 7, name: 'Zuleica Teste', nicknames: [capital(word)] };
    const named = chatWith([student], [7]);
    const unnamed = chatWith([{ number: 7, name: 'Zuleica Teste', nicknames: [] }], [7]);
    const expected = shortForms.has(word) ? result('oi [removido]', ['Aluno7']) : result('oi Aluno7');
    expect(named.clean(`oi ${capital(word)}`)).toEqual(expected);
    // The word `dores` is also a health word. So this compares two results, and does not say what the result is.
    expect(named.clean(`oi ${word}`)).toEqual(unnamed.clean(`oi ${word}`));
  });
});

describe('an ordinary word that is also a name', () => {
  it.each(wordsOf('Ordinary words'))('counts for another group only with a capital letter: %s', (word) => {
    const quiteria: Student = { number: 1, name: 'Quitéria Teste', nicknames: [] };
    const named = chatWith([quiteria, { number: 7, name: `${capital(word)} Teste`, nicknames: [] }], [1]);
    const unnamed = chatWith([quiteria, { number: 7, name: 'Zuleica Teste', nicknames: [] }], [1]);
    expect(named.clean(`oi ${capital(word)}`)).toEqual(result('oi [removido]', []));
    expect(named.clean(`oi ${word}`)).toEqual(unnamed.clean(`oi ${word}`));
  });

  it('counts for another group if all its letters are capitals', () => {
    expect(chat('Ana').clean('a VITÓRIA vem')).toEqual(result('a [removido] vem', []));
  });

  it('counts for another group in small letters if another part of the name follows', () => {
    expect(chat('Ana').clean('a vitória rocha vem')).toEqual(result('a [removido] vem', []));
  });

  it('is always the name if the student is in this chat', () => {
    expect(chat('Rosa and Marco').clean('a rosa não vai')).toEqual(result('a Aluno15 não vai'));
  });
});

describe('a username', () => {
  it.each([
    ['Ana', '@ana_souza você vem?', 'Aluno7 você vem?'],
    ['Ana', '@Ana_Souza você vem?', 'Aluno7 você vem?'],
    ['Ana', 'fala com @ana_souza.', 'fala com Aluno7.'],
    ['Ana', '@Treino_Bot, hoje não vou', 'bot, hoje não vou'],
    ['Rosa and Marco', 'oi @Marco', 'oi Aluno16'],
    ['Rosa and Marco', 'oi @marco', 'oi Aluno16'],
    ['Rosa and Marco', 'oi @vi', 'oi Aluno16'],
    ['André', '@André não vem', 'Aluno17 não vem'],
    ['Private', '@Ana Lima cancelou', 'Aluno12 cancelou'],
  ])('leads to a person of this chat, or to the bot. %s: %s', (name, message, claude) => {
    expect(chat(name).clean(message)).toEqual(result(claude));
  });

  it.each([
    ['Ana', 'fala com o @bruno_lima', 'fala com o [removido]'],
    ['Ana, two Anas', '@Ana Lima cancelou', '[removido] cancelou'],
  ])('is hidden if it belongs to nobody of this chat. %s: %s', (name, message, claude) => {
    expect(chat(name).clean(message)).toEqual(result(claude, []));
  });
});

// "After an @", point 4: the rules under "Who is meant" apply there too, so the longest name wins. A later part of a name
// with an apostrophe is a part of the name, as it is without the @.
describe('a name after an @ with an apostrophe in a later part', () => {
  const students: Student[] = [ANA, { number: 12, name: "Ana D'Ávila", nicknames: [] }];
  const chats = [
    { where: 'only the other Ana is in the chat', here: [7], claude: '[removido] cancelou', people: [[]] },
    { where: 'only she is in the chat', here: [12], claude: 'Aluno12 cancelou', people: [] },
    { where: 'both are in the chat', here: [7, 12], claude: 'Aluno12 cancelou', people: [] },
  ];

  describe.each(chats)('if $where', ({ here, claude, people }) => {
    it.each(["@Ana D'Ávila cancelou", '@Ana D\u2019Ávila cancelou', "@ana d'avila cancelou"])('is the longest name: %s', (message) => {
      expect(chatWith(students, here).clean(message)).toEqual(result(claude, ...people));
    });
  });

  it('is the longest name for any surname and any of the five signs', async () => {
    const letters = fc.string({ unit: fc.constantFrom('w', 'x', 'y', 'z', 'ý', 'ź'), minLength: 2, maxLength: 6 });
    const sign = fc.constantFrom("'", '\u2019', '\u2018', '\u00b4', '`');
    await fc.assert(
      fc.property(letters, sign, fc.constantFrom(...chats), (rest, apostrophe, { here, claude, people }) => {
        const surname = `D${apostrophe}${capital(rest)}`;
        const { clean } = chatWith([ANA, { number: 12, name: `Ana ${surname}`, nicknames: [] }], here);
        expect(clean(`@Ana ${surname} cancelou`)).toEqual(result(claude, ...people));
      }),
    );
  });
});

// S44 and CUJ 13: nobody has registered the username, so it can be everybody of the chat who has no registered username.
describe('a username that nobody has registered', () => {
  it.each([
    // A name counts only if the whole username is the first word of the name.
    ['oi @ana_costa', 'oi [removido]'],
    ['oi @_ana', 'oi [removido]'],
    ['oi @carla_reis99', 'oi [removido]'],
    ['oi @paula', 'oi [removido]'],
    ['fala com @exemplo_fit', 'fala com [removido]'],
  ])('can be only the trainer, and still does not become the code name: %s', (message, claude) => {
    expect(chat('Ana').clean(message)).toEqual(result(claude, ['Treinador']));
  });

  it('can be every person of the chat without a registered username', () => {
    expect(chat('Pair').clean('a @carla_reis99 não vem hoje')).toEqual(result('a [removido] não vem hoje', ['Treinador', 'Aluno9']));
  });

  it('can be nobody if every person of the chat has a registered username', () => {
    const { clean } = createCleaning({ ...LEO, nicknames: ['@leo_exemplo'] }, [ANA], BOT);
    expect(clean('segue a @academia_exemplo', [7])).toEqual(result('segue a [removido]', []));
  });
});

describe('where a username ends', () => {
  it.each([
    ['@ana_souza.22/12 não vou', 'Aluno7.22/12 não vou'],
    ['@ana_souza.hoje não vou', 'Aluno7.hoje não vou'],
    ['@ANA_SOUZA...', 'Aluno7...'],
    ['@treino_bot.Paguei 500', 'bot.Paguei 500'],
  ])('is at the first point if it is registered, or the one of the bot: %s', (message, claude) => {
    expect(chat('Ana').clean(message)).toEqual(result(claude));
  });
});

// S43: the username of somebody in another group is also a first name in this chat.
describe('a registered username of another group that is a first name in this chat', () => {
  const students: Student[] = [
    { number: 9, name: 'Carla Reis', nicknames: [] },
    { number: 20, name: 'Bia Lima', nicknames: ['@carla'] },
  ];

  it('is hidden, and is not the student with this name', () => {
    const { clean } = chatWith(students, [9]);
    expect(clean('oi @carla')).toEqual(result('oi [removido]', []));
    expect(clean('oi Carla')).toEqual(result('oi Aluno9'));
  });

  it('is the code name of its owner in the group of the owner', () => {
    expect(chatWith(students, [20]).clean('oi @carla')).toEqual(result('oi Aluno20'));
  });
});

describe('the username of the bot', () => {
  const NOT_ALLOWED = new Error('the username of the bot is not allowed');

  it.each(['', '@treino_bot', 'treino bot', ' treino_bot', '7_bot', '_bot'])('stops the bot at the start if it is "%s"', (username) => {
    expect(() => createCleaning(LEO, [ANA], username)).toThrow(NOT_ALLOWED);
  });

  it('can have capital letters, and is found in any spelling', () => {
    expect(createCleaning(LEO, [ANA], 'Treino_Bot').clean('@treino_BOT vem', [7])).toEqual(result('bot vem'));
  });

  it('is allowed if it begins with a letter and has only the letters a to z, digits and underscores', async () => {
    await fc.assert(fc.property(fc.stringMatching(/^[A-Za-z]\w{0,31}$/), (username) => {
      expect(() => createCleaning(LEO, [ANA], username)).not.toThrow();
    }));
  });

  it('is not allowed with any other character in it', async () => {
    const part = fc.stringMatching(/^\w{0,10}$/);
    const other = fc.string({ unit: 'binary', minLength: 1, maxLength: 1 }).filter((character) => !/^\w$/.test(character));
    await fc.assert(fc.property(part, other, part, (start, character, end) => {
      expect(() => createCleaning(LEO, [ANA], `${start}${character}${end}`)).toThrow(NOT_ALLOWED);
    }));
  });
});

// `domingos` is a very common word, so it is a name only if it is written like the name.
describe('a student called Domingos', () => {
  const students: Student[] = [ANA, { number: 20, name: 'Domingos Teste', nicknames: [] }];

  it('does not take the word for Sundays', () => {
    expect(chatWith(students, [7]).clean('aos domingos não vou')).toEqual(result('aos domingos não vou'));
  });

  it('is hidden if it is written like the name', () => {
    expect(chatWith(students, [7]).clean('o Domingos não vai')).toEqual(result('o [removido] não vai', []));
  });
});

describe('toReaderChat', () => {
  it('writes code names into every field, and [foto] where a photo was', () => {
    const cleanedChat: CleanedChat = {
      kind: 'group',
      now: '2026-12-22T12:06',
      students: [8, 9],
      plan: [
        { students: [8, 9], weekday: 'Tuesday', time: '18:00' },
        { students: [9], weekday: 'Thursday', time: '07:30' },
      ],
      earlierMessages: [
        { id: 'm1', at: '2026-12-21T20:00', from: 'bot', text: alreadyCleaned('o Aluno8 veio hoje?'), photo: false },
        { id: 'm2', at: '2026-12-21T20:05', from: 'trainer', text: alreadyCleaned('veio sim'), photo: false },
      ],
      newMessages: [
        { id: 'm3', at: '2026-12-22T12:00', from: 8, text: alreadyCleaned('a Aluno9 não vai'), photo: false },
        { id: 'm4', at: '2026-12-22T12:01', from: 9, text: alreadyCleaned(''), photo: true },
        { id: 'm5', at: '2026-12-22T12:02', from: 'trainer', text: alreadyCleaned('a Aluno7 veio'), photo: true },
      ],
    };
    expect(toReaderChat(cleanedChat)).toStrictEqual({
      kind: 'group',
      now: '2026-12-22T12:06',
      trainer: 'Treinador',
      students: ['Aluno8', 'Aluno9'],
      plan: [
        { students: ['Aluno8', 'Aluno9'], weekday: 'Tuesday', time: '18:00' },
        { students: ['Aluno9'], weekday: 'Thursday', time: '07:30' },
      ],
      earlierMessages: [
        { id: 'm1', at: '2026-12-21T20:00', from: 'bot', text: 'o Aluno8 veio hoje?' },
        { id: 'm2', at: '2026-12-21T20:05', from: 'Treinador', text: 'veio sim' },
      ],
      newMessages: [
        { id: 'm3', at: '2026-12-22T12:00', from: 'Aluno8', text: 'a Aluno9 não vai' },
        { id: 'm4', at: '2026-12-22T12:01', from: 'Aluno9', text: '[foto]' },
        { id: 'm5', at: '2026-12-22T12:02', from: 'Treinador', text: '[foto] a Aluno7 veio' },
      ],
    });
  });

  // The check of the types runs this test: a name, or a text that was not cleaned, must not fit into the chat.
  it('takes numbers and not names, and only texts that were cleaned', () => {
    type CleanedMessage = CleanedChat['newMessages'][number];
    expectTypeOf<CleanedChat['students'][number]>().toEqualTypeOf<number>();
    expectTypeOf<CleanedChat['plan'][number]['students'][number]>().toEqualTypeOf<number>();
    expectTypeOf<CleanedMessage['from']>().toEqualTypeOf<number | 'trainer' | 'bot'>();
    expectTypeOf<string>().not.toExtend<CleanedMessage['text']>();
  });
});

// `clean` belongs to createCleaning here, because the helper takes any text.
describe('a text that was cleaned before', () => {
  it('does not fit into clean if it comes from alreadyCleaned', () => {
    const { clean } = createCleaning(LEO, [ANA], BOT);
    // @ts-expect-error a second cleaning would hide the code name
    const again = clean(alreadyCleaned('a Aluno7 não vai'), [7]);
    expect(again).toEqual(result('a [removido] não vai', []));
  });

  it('does not fit into clean if it comes from clean', () => {
    const { clean } = createCleaning(LEO, [ANA], BOT);
    const first = clean('a Ana não vai', [7]);
    if (!first.cleaned) throw new Error(first.reason);
    // @ts-expect-error a second cleaning would hide the code name
    const again = clean(first.text, [7]);
    expect(again).toEqual(result('a [removido] não vai', []));
  });

  // S40: a saved text has the real names. The check of the types runs this test.
  it('does not fit into alreadyCleaned if it is a saved text', () => {
    const { clean, toSave } = createCleaning(LEO, [ANA], BOT);
    const first = clean('a Ana não vai', [7]);
    if (!first.cleaned) throw new Error(first.reason);
    const saved = toSave(first.text);
    // @ts-expect-error a saved text must never go to Claude
    const again = alreadyCleaned(saved);
    expect(again).toBe('a Ana não vai');
  });
});

describe('where a name begins and ends', () => {
  const students: Student[] = [
    { number: 1, name: 'Íris Campos', nicknames: [] },
    { number: 2, name: 'Lia Moraes', nicknames: [] },
    { number: 3, name: 'Anaí Duarte', nicknames: [] },
  ];

  it.each([
    ['a íris e a iris', 'a Aluno1 e a Aluno1'],
    ['a família da Lia', 'a família da Aluno2'],
    ['a Ana e a Anaí', 'a Ana e a Aluno3'],
  ])('is where the letters begin and end, also with accents: %s', (message, claude) => {
    expect(chatWith(students, [1, 2, 3]).clean(message)).toEqual(result(claude));
  });

  it('does not take the start of a longer name', () => {
    expect(chat('Ana').clean('a Anaí não vem')).toEqual(result('a Anaí não vem'));
  });

  // A named gap of the design.
  it.each(['valeu #AnaSouza', 'aAna não vem'])('does not find a name that touches a letter: %s', (message) => {
    expect(chat('Ana').clean(message)).toEqual(result(message));
  });

  it('is not at the next sentence, although it begins with a surname', () => {
    expect(chat('Private').clean('hoje só a Ana. Dias 22 e 24 viajo')).toEqual(result('hoje só a [removido]. Dias 22 e 24 viajo', ['Aluno7', 'Aluno12']));
  });

  it.each([
    ['a line break', 'a Ana\nDias 22 e 24 viajo', 'a Aluno7\nDias 22 e 24 viajo'],
    ['three spaces', 'a Ana   Dias 22 e 24 viajo', 'a Aluno7   Dias 22 e 24 viajo'],
  ])('is before %s', (_what, message, claude) => {
    expect(chat('Ana').clean(message)).toEqual(result(claude));
  });

  it.each([
    ['two spaces', 'a Ana  Dias não vem'],
    ['a dash', 'a Ana-Dias não vem'],
  ])('is not at %s between two parts of the name', (_what, message) => {
    expect(chat('Ana').clean(message)).toEqual(result('a Aluno7 não vem'));
  });

  it.each(["a Ana D'Ávila veio", 'a ana d\u2019avila veio'])('is not at an apostrophe: %s', (message) => {
    const { clean } = chatWith([{ number: 7, name: "Ana D'Ávila", nicknames: [] }], [7]);
    expect(clean(message)).toEqual(result('a Aluno7 veio'));
  });
});

describe('the parts of a name', () => {
  it.each([
    ['in another order', 'a Ana Dias Souza não vem', 'a Aluno7 não vem'],
    ['a very common word in small letters, and another part after it', 'a ana dias souza não vem', 'a Aluno7 não vem'],
    ['a very common word in small letters at the end', 'a ana souza dias não vem', 'a Aluno7 dias não vem'],
    ['a surname alone', 'a Souza não vem', 'a Souza não vem'],
  ])('count or stay, %s', (_what, message, claude) => {
    expect(chat('Ana').clean(message)).toEqual(result(claude));
  });

  it('tell two people with the same first name apart, and small words are not enough', () => {
    const { clean } = chatWith([{ number: 19, name: 'Bia da Silva', nicknames: [] }, { number: 20, name: 'Bia da Costa', nicknames: [] }], [19, 20]);
    expect(clean('a Bia da Silva veio')).toEqual(result('a Aluno19 veio'));
    expect(clean('a Bia da Costa veio')).toEqual(result('a Aluno20 veio'));
    expect(clean('a Bia da academia')).toEqual(result('a [removido] da academia', ['Aluno19', 'Aluno20']));
  });

  it('do not take a small word that belongs to the sentence', () => {
    expect(chat('Bia').clean('a Bia da academia')).toEqual(result('a Aluno19 da academia'));
  });

  it('are all needed in a nickname', () => {
    const { clean } = chatWith([{ number: 7, name: 'Zuleica Teste', nicknames: ['Dona Zu'] }], [7]);
    expect(clean('a dona zu não vem')).toEqual(result('a Aluno7 não vem'));
    expect(clean('a dona não vem')).toEqual(result('a dona não vem'));
  });

  it('are not found with ç in place of c', () => {
    expect(chat('Rosa and Marco').clean('em março Pires viaja')).toEqual(result('em março Pires viaja'));
  });
});

// S26: a name that is written in an unusual way.
describe('a name in unusual characters', () => {
  it.each([
    ['U+000A', '\n'],
    ['U+000D', '\r'],
    ['U+000D and U+000A', '\r\n'],
    ['U+000B', '\u000b'],
    ['U+000C', '\u000c'],
    ['U+0085', '\u0085'],
    ['U+2028', '\u2028'],
    ['U+2029', '\u2029'],
  ])('is found after the line break %s, which becomes a normal one', (_name, lineBreak) => {
    expect(chat('Ana').clean(`hoje${lineBreak}Ana`)).toEqual(result('hoje\nAluno7'));
  });

  it.each([
    ['U+200B inside', 'a A\u200bna não vai'],
    ['U+00AD inside', 'a An\u00ada não vai'],
    ['U+200D inside', 'a A\u200dna não vai'],
    ['styled letters', 'a \u{1d400}\u{1d427}\u{1d41a} não vai'],
    ['U+00A0 between the words', 'a Ana\u00a0Souza não vai'],
    ['the dash U+2011 between the words', 'a Ana\u2011Souza não vai'],
    ['U+115F inside', 'a A\u115fna não vai'],
    ['U+034F inside', 'a A\u034fna não vai'],
    ['U+FE0F inside', 'a An\ufe0fa não vai'],
    ['U+20E3 inside', 'a An\u20e3a não vai'],
    ['full-width letters', 'a \uff21\uff4e\uff41 não vai'],
    ['U+1D538 as the first letter', 'a \u{1d538}na não vai'],
  ])('is found with %s', (_what, message) => {
    expect(chat('Ana').clean(message)).toEqual(result('a Aluno7 não vai'));
  });

  it('is found with U+2102 as its first letter', () => {
    expect(chat('Pair').clean('a \u2102arla não vai')).toEqual(result('a Aluno9 não vai'));
  });

  it.each([
    ['an ordinal with ª', '2ª feira'],
    ['an ordinal with º', '1º lugar'],
    ['a square metre', 'uns 20 m²'],
    ['the emoji U+2139', 'info \u2139\ufe0f'],
    ['the emoji U+2764', 'vem \u2764\ufe0f'],
  ])('does not change %s', (_what, message) => {
    expect(chat('Ana').clean(message)).toEqual(result(message));
  });

  it.each([
    ['normal letters', 'o Andre\u0301 não vai'],
    ['styled letters', 'o \u{1d400}\u{1d427}\u{1d41d}\u{1d42b}\u{1d41e}\u0301 não vai'],
  ])('is found with the accent as a separate character, in %s', (_what, message) => {
    expect(chat('André').clean(message)).toEqual(result('o Aluno17 não vai'));
  });

  it('is found if it was registered with the accent as a separate character', () => {
    const { clean } = chatWith([{ number: 7, name: 'Andre\u0301 Lima', nicknames: [] }], [7]);
    expect(clean('o Andr\u00e9 não vai')).toEqual(result('o Aluno7 não vai'));
  });

  it.each([
    ['several people', '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}'],
    ['a runner with a skin tone', '\u{1f3c3}\u{1f3fd}\u200d\u2640\ufe0f'],
    ['a burning heart', '\u2764\ufe0f\u200d\u{1f525}'],
  ])('does not break an emoji that is made of several characters: %s', (_what, emoji) => {
    expect(chat('Ana').clean(`a Ana vem ${emoji}`)).toEqual(result(`a Aluno7 vem ${emoji}`));
  });

  it.each([
    ['before', 'oi\u200d\u{1f525} Ana', 'oi\u{1f525} Aluno7'],
    ['after', '\u{1f525}\u200dAna', '\u{1f525}Aluno7'],
  ])('loses the joiner U+200D if a letter stands %s it', (_where, message, claude) => {
    expect(chat('Ana').clean(message)).toEqual(result(claude));
  });
});

// S27: somebody writes like the bot.
describe('a typed code name or placeholder', () => {
  it.each([
    'Aluno2',
    'ALUNO2',
    'aluna2',
    'aluno-2',
    'aluno_2',
    'Aluno12',
    'Alu\u200bno2',
    'Aluno\uff12',
    'aluno\u20112',
  ])('is hidden as a person if it is a code name: %s', (typed) => {
    expect(chat('Ana').clean(`o ${typed} faltou`)).toEqual(result('o [removido] faltou', []));
  });

  it('is hidden up to its last digit', () => {
    expect(chat('Ana').clean('o aluno18h')).toEqual(result('o [removido]h', []));
  });

  it.each(['[SAUDE]', '[sa\u00fade]', '[NUMERO]', '[removido]', '[foto]'])('is hidden without a person if it is a placeholder: %s', (typed) => {
    expect(chat('Ana').clean(`hoje ${typed} não`)).toEqual(result('hoje [removido] não', null));
  });

  it.each(['aluno 2', 'aluno 18h', 'alunos 2', 'aluno 2,5', 'aluno 50 reais', 'exaluno2', 'a Treinadora chegou'])('is not the ordinary text: %s', (message) => {
    expect(chat('Ana').clean(message)).toEqual(result(message));
  });

  it.each(['Treinador', 'TREINADOR', 'treinador'])('becomes the ordinary word in small letters if it is %s', (typed) => {
    expect(chat('Ana').clean(`${typed}, hoje não vou`)).toEqual(result('treinador, hoje não vou'));
  });
});

// S28: a class must not be charged to the wrong student.
describe('the way back from a code name', () => {
  it('leads to the right one of any two students, and saves the right name for both', async () => {
    const number = fc.integer({ min: 1, max: 9999 });
    const anyTwo = fc.tuple(number, number).filter(([first, second]) => first !== second);
    // Two random numbers almost never begin with the same digits. So these pairs are made on purpose, such as 1 and 12.
    const sameStart = fc.tuple(fc.integer({ min: 1, max: 999 }), fc.integer({ min: 0, max: 9 })).map(([start, digit]): [number, number] => [start, start * 10 + digit]);
    await fc.assert(fc.property(fc.oneof(anyTwo, sameStart), fc.boolean(), ([one, other], swapped) => {
      const [first, second] = swapped ? [other, one] : [one, other];
      const quiteria: Student = { number: first, name: 'Quitéria Teste', nicknames: [] };
      const zuleica: Student = { number: second, name: 'Zuleica Prova', nicknames: [] };
      const { toSave, whoIs } = createCleaning(LEO, [quiteria, zuleica], BOT);
      const [a, b] = [`Aluno${String(first)}`, `Aluno${String(second)}`];
      expect([whoIs(a), whoIs(b)]).toEqual([quiteria, zuleica]);
      expect(toSave(alreadyCleaned(`a ${a}, a ${b}, a ${b} e a ${a}`))).toBe('a Quitéria, a Zuleica, a Zuleica e a Quitéria');
    }));
  });

  it('leads to one of the students 1 and 12, or to nobody', () => {
    const one: Student = { number: 1, name: 'Ana Souza', nicknames: [] };
    const twelve: Student = { number: 12, name: 'Ana Lima', nicknames: [] };
    const { whoIs } = createCleaning(LEO, [one, twelve], BOT);
    expect(['Aluno1', 'Aluno12', 'Aluno123', 'aluno1'].map(whoIs)).toEqual([one, twelve, null, null]);
  });

  it('leads to the trainer', () => {
    expect(createCleaning(LEO, [ANA], BOT).whoIs('Treinador')).toBe('trainer');
  });

  it.each(['Aluno99', 'aluno7', 'Aluno07', '', 'Aluno', 'Ana', 'treinador', 'constructor'])('leads to nobody for "%s"', (codeName) => {
    expect(createCleaning(LEO, [ANA], BOT).whoIs(codeName)).toBeNull();
  });

  it.each([
    ['puts [removido] in place of every other placeholder', 'a Aluno7 [SAUDE], [NUMERO], [removido]', 'a Ana [removido], [removido], [removido]'],
    ['keeps a code name that nobody has', 'a Aluno99, a Aluno77 e a Aluno7', 'a Aluno99, a Aluno77 e a Ana'],
    ['keeps the ordinary word treinador', 'o treinador e o Treinador', 'o treinador e o Léo'],
  ])('%s', (_what, forClaude, saved) => {
    expect(createCleaning(LEO, [ANA], BOT).toSave(alreadyCleaned(forClaude))).toBe(saved);
  });

  it('saves the full names if two first names are the same without accents, also in different groups', () => {
    const { save } = chatWith([{ number: 7, name: 'André Lima', nicknames: [] }, { number: 8, name: 'Andre Costa', nicknames: [] }], [7]);
    expect(save('o André não vai')).toBe('o André Lima não vai');
  });

  it('saves the full names if the trainer and a student have the same first name', () => {
    const { toSave } = createCleaning(LEO, [{ number: 7, name: 'Léo Souza', nicknames: [] }], BOT);
    expect(toSave(alreadyCleaned('o Treinador e o Aluno7'))).toBe('o Léo Martins e o Léo Souza');
  });
});

// S31: a message must not get into a log or an error.
describe('a message that cannot be cleaned', () => {
  // This message has a health word. That is no problem here, because it is never cleaned.
  const message = 'a Ana Souza Dias está com dengue';

  /** Cleans the message while a part of JavaScript that the cleaning needs throws an error with the message in it. */
  function cleanWithError(): unknown {
    const { clean } = chat('Ana');
    const normalize = Object.getOwnPropertyDescriptor(String.prototype, 'normalize');
    if (normalize === undefined) throw new Error('String.prototype has no normalize');
    const broken = (): never => {
      throw new Error(`cannot normalize: ${message}`);
    };
    Object.defineProperty(String.prototype, 'normalize', { ...normalize, value: broken });
    try {
      return clean(message);
    } finally {
      Object.defineProperty(String.prototype, 'normalize', normalize);
    }
  }

  it('gives a fixed reason and nothing else', () => {
    expect(cleanWithError()).toStrictEqual(STOPPED);
  });

  it('is not in what is printed for the result', () => {
    const printed = inspect(cleanWithError());
    expect(printed).toContain(STOPPED.reason);
    expect(message.split(' ').filter((word) => word.length > 1 && printed.includes(word))).toEqual([]);
  });

  it('is not written to the console', () => {
    const written: unknown[] = [];
    for (const method of ['debug', 'error', 'info', 'log', 'warn'] as const) {
      vi.spyOn(console, method).mockImplementation((...values: unknown[]) => {
        written.push(...values);
      });
    }
    cleanWithError();
    expect(written).toEqual([]);
  });

  it.each([
    ['undefined', undefined],
    ['null', null],
    ['a number', 42],
    ['a text with 10,001 characters', 'a Ana'.padEnd(10_001, ' oi')],
    // S33: one character becomes 18 when the text is made uniform.
    ['a text with 10,800 characters after it is made uniform', '\ufdfa'.repeat(600)],
  ])('gives the same reason for %s', (_what, original) => {
    expect(chat('Ana').clean(original as unknown as string)).toStrictEqual(STOPPED);
  });

  // The caller forgot the list. Then an error would stop the caller, and could end in a log.
  it.each([
    ['undefined', undefined],
    ['null', null],
    ['a number', 42],
  ])('gives the same reason if the list of the students of the chat is %s', (_what, here) => {
    const { clean } = createCleaning(LEO, [ANA], BOT);
    expect(clean('a Ana não vai', here as unknown as number[])).toStrictEqual(STOPPED);
  });

  it('is not one with 10,000 characters', () => {
    const rest = ''.padEnd(9_995, ' oi');
    const longest = `a Ana${rest}`;
    expect(longest).toHaveLength(10_000);
    expect(chat('Ana').clean(longest)).toEqual(result(`a Aluno7${rest}`));
  });

  it('is not an empty one', () => {
    expect(chat('Ana').clean('')).toEqual(result(''));
  });

  // S39: the bot still has an old list of students.
  it('says that a student of the chat is not registered', () => {
    expect(chatWith([ANA], [7, 99]).clean('a Ana não vai')).toStrictEqual(NOT_REGISTERED);
  });
});

// S32: a name must not get into a log. Each list has only one mistake, so there is only one right error.
describe('a mistake in the list of people', () => {
  const mistakes: { what: string; students: Student[]; error: string }[] = [
    { what: 'a number that is there twice', students: [ANA, BRUNO, { number: 7, name: 'Carla Reis', nicknames: [] }], error: 'two students have the number 7' },
    ...[0, -1, 1.5].map((number) => (
      { what: `the number ${String(number)}`, students: [ANA, { ...BRUNO, number }], error: `a student has the number ${String(number)}, which is not a whole number above zero` }
    )),
  ];

  it.each(mistakes)('stops the bot at the start, with the number and without a name: $what', ({ students, error }) => {
    const found = errorOf(students).message;
    expect(found).toBe(error);
    const names = ['Léo', 'Martins', 'Ana', 'Souza', 'Dias', 'Aninha', 'ana_souza', 'Bruno', 'Lima', 'Carla', 'Reis'];
    expect(names.filter((name) => found.includes(name))).toEqual([]);
  });
});

// The rules R1 to R6 of the design. S32, S46, S47 and S49: only what the search can find is accepted, nothing is
// corrected, and the error says where the text stands, but never what it is.
describe('what may be registered', () => {
  interface Refusal {
    student: number | null;
    what: 'name' | 'nickname' | 'username';
    place: number | null;
    reason: 'empty' | 'sign' | 'one letter' | 'word' | 'username' | 'bot';
  }
  type Reason = Refusal['reason'];

  function withNickname(nickname: string): Student {
    return { number: 7, name: 'Zuleica Teste', nicknames: [nickname] };
  }

  function withName(name: string): Student {
    return { number: 7, name, nicknames: [] };
  }

  /** Everything that the caller can read in the error. It does not need the class, so every test can say what is wrong. */
  function refusalOf(students: readonly Student[], trainer?: Trainer) {
    const { name, message, student, what, place, reason } = errorOf(students, trainer) as Error & Partial<Refusal>;
    return { name, message, student, what, place, reason };
  }

  /** What `refusalOf` has to give. */
  function refused(refusal: Refusal) {
    const who = refusal.student === null ? 'the trainer' : `student ${String(refusal.student)}`;
    const where = refusal.place === null ? 'name' : `nicknames[${String(refusal.place)}]`;
    return { name: 'RefusedError', message: `${who}: ${where} is refused, reason: ${refusal.reason}`, ...refusal };
  }

  describe('as a nickname', () => {
    it.each([
      'Dona Zu', 'Ana-Clara', 'JP', 'RS', 'Dê', 'Bia Dois', 'Cabeça', 'Falto', 'Robot', 'Cancelier', "D'Angelo",
    ])('is %s', (nickname) => {
      expect(() => createCleaning(LEO, [withNickname(nickname)], BOT)).not.toThrow();
    });

    const notAllowed: [string, Reason][] = [
      ['', 'empty'],
      ['Bia 2', 'sign'],
      ['R9', 'sign'],
      ['J.P.', 'sign'],
      ['ju_fit', 'sign'],
      ['Ana 🌸', 'sign'],
      ['Aninha ', 'sign'],
      [' Aninha', 'sign'],
      ['ana_souza', 'sign'],
      ['Dona   Zu', 'sign'],
      ["D' Angelo", 'sign'],
      ['Aluno7', 'sign'],
      ['R', 'one letter'],
      ['Ana N', 'one letter'],
      ['E A', 'one letter'],
      ['Vera e Rui', 'one letter'],
      ['Zé Treinador', 'word'],
      ['Treinadora', 'word'],
      ["D'Treinador", 'word'],
      ['Aluna', 'word'],
      ['BOT', 'word'],
      ['Sexta-feira', 'word'],
      ['nao vem', 'word'],
    ];

    it.each(notAllowed)('is not %j, because of: %s', (nickname, reason) => {
      expect(refusalOf([withNickname(nickname)])).toEqual(refused({ student: 7, what: 'nickname', place: 0, reason }));
    });

    it('is not the invisible character U+200B alone, because nothing is left of it', () => {
      expect(refusalOf([withNickname('\u200b')])).toEqual(refused({ student: 7, what: 'nickname', place: 0, reason: 'empty' }));
    });

    it.each(wordsOf('Not in a nickname'))('is not a text with a word that can decide if a class is charged: %s', (word) => {
      for (const nickname of [capital(word), `Zuca ${word}`, `${word.toUpperCase()} Zuca`]) {
        expect(refusalOf([withNickname(nickname)])).toEqual(refused({ student: 7, what: 'nickname', place: 0, reason: 'word' }));
      }
    });
  });

  describe('as a name', () => {
    it.each([
      'Ana Coutinho e Silva', 'ANA COUTINHO E SILVA', 'Seu Jorge Lima', 'Maria D\u2019Ávila', 'Domingo Sexta',
    ])('is %s', (name) => {
      expect(() => createCleaning(LEO, [withName(name)], BOT)).not.toThrow();
    });

    const notAllowed: [string, Reason][] = [
      ['', 'empty'],
      ['Ana P. Souza', 'sign'],
      ['12', 'sign'],
      ['@ana_souza', 'sign'],
      ['Ana Souza ', 'sign'],
      ['Ana P Souza', 'one letter'],
      ['e Ana', 'one letter'],
      ['Ana e', 'one letter'],
      ['Aluna Teste', 'word'],
      ['Zé Treinador', 'word'],
      ['Treinadora Ana', 'word'],
    ];

    it.each(notAllowed)('is not %j, because of: %s', (name, reason) => {
      expect(refusalOf([withName(name)])).toEqual(refused({ student: 7, what: 'name', place: null, reason }));
    });
  });

  describe('as a username', () => {
    it.each(['@ana_souza', '@Ana_Souza', '@aluno_2024'])('is %s', (username) => {
      expect(() => createCleaning(LEO, [withNickname(username)], BOT)).not.toThrow();
    });

    const notAllowed: [string, Reason][] = [
      ['@ana_souza ', 'username'],
      ['@@ana_souza', 'username'],
      ['@7fit', 'username'],
      ['@_zu', 'username'],
      ['@ana.souza', 'username'],
      ['@', 'username'],
      ['@João', 'username'],
      ['@treino_bot', 'bot'],
      ['@Treino_Bot', 'bot'],
    ];

    it.each(notAllowed)('is not %j, because of: %s', (username, reason) => {
      expect(refusalOf([withNickname(username)])).toEqual(refused({ student: 7, what: 'username', place: 0, reason }));
    });
  });

  describe('for the trainer', () => {
    const names: [string, Reason][] = [
      ['', 'empty'],
      ['Léo Bot', 'word'],
      ['Aluna Teste', 'word'],
      ['Zé Treinador', 'word'],
      ['Treinadora Ana', 'word'],
    ];

    it.each(names)('is not the name %j, because of: %s', (name, reason) => {
      expect(refusalOf([ANA], { ...LEO, name })).toEqual(refused({ student: null, what: 'name', place: null, reason }));
    });

    const nicknames: [string, Refusal['what'], Reason][] = [
      ['Hoje', 'nickname', 'word'],
      ['Treinador', 'nickname', 'word'],
      ['@7', 'username', 'username'],
    ];

    it.each(nicknames)('is not %j as a %s, because of: %s', (nickname, what, reason) => {
      expect(refusalOf([ANA], { ...LEO, nicknames: [nickname] })).toEqual(refused({ student: null, what, place: 0, reason }));
    });
  });

  // The other tests put this text together from its parts. These are the examples of the design, word for word.
  it.each([
    ['student 7: nicknames[1] is refused, reason: sign', LEO, ['Aninha', 'Bia 2']],
    ['student 7: nicknames[2] is refused, reason: username', LEO, ['Aninha', 'Bia', '@7fit']],
    ['the trainer: name is refused, reason: empty', { ...LEO, name: '' }, ['Aninha']],
  ])('has an error with the text: %s', (message, trainer, nicknames) => {
    expect(errorOf([{ ...ANA, nicknames }], trainer).message).toBe(message);
  });

  // Every text of this list is a mistake. The tests repair one after the other.
  describe('is checked in the order of the list', () => {
    const MISTAKES: { bad: string; good: string; refusal: Refusal }[] = [
      { bad: '', good: 'Léo Martins', refusal: { student: null, what: 'name', place: null, reason: 'empty' } },
      { bad: 'Treinador', good: 'Leozinho', refusal: { student: null, what: 'nickname', place: 0, reason: 'word' } },
      { bad: '@7', good: '@leo_exemplo', refusal: { student: null, what: 'username', place: 1, reason: 'username' } },
      { bad: 'Ana P. Souza', good: 'Ana Souza', refusal: { student: 9, what: 'name', place: null, reason: 'sign' } },
      { bad: 'R', good: 'Aninha', refusal: { student: 9, what: 'nickname', place: 0, reason: 'one letter' } },
      { bad: '@ana_souza ', good: '@ana_souza', refusal: { student: 9, what: 'username', place: 1, reason: 'username' } },
      { bad: 'Aluna Teste', good: 'Zuleica Teste', refusal: { student: 7, what: 'name', place: null, reason: 'word' } },
      // Here the username comes first, because it stands first.
      { bad: '@treino_bot', good: '@zu_fit', refusal: { student: 7, what: 'username', place: 0, reason: 'bot' } },
      { bad: 'Bia 2', good: 'Bia', refusal: { student: 7, what: 'nickname', place: 1, reason: 'sign' } },
    ];

    /** Three people with a name and two nicknames each. Student 9 stands before student 7. */
    function listAfter(repairs: number): { trainer: Trainer; students: Student[] } {
      const texts = MISTAKES.map(({ bad, good }, index) => (index < repairs ? good : bad));
      const [trainer, first, second] = [0, 3, 6].map((start) => {
        const [name = '', ...nicknames] = texts.slice(start, start + 3);
        return { name, nicknames };
      });
      if (trainer === undefined || first === undefined || second === undefined) throw new Error('this list has three people');
      return { trainer, students: [{ number: 9, ...first }, { number: 7, ...second }] };
    }

    it.each(MISTAKES.map((mistake, repairs) => ({ ...mistake, repairs })))('finds the $refusal.what "$bad" (repaired before it: $repairs)', ({ refusal, repairs }) => {
      const { trainer, students } = listAfter(repairs);
      expect(refusalOf(students, trainer)).toEqual(refused(refusal));
    });

    it('finds nothing after the last repair', () => {
      const { trainer, students } = listAfter(MISTAKES.length);
      expect(() => createCleaning(trainer, students, BOT)).not.toThrow();
    });

    it('finds the username of the bot first, then the numbers of the students, and then a refused text', () => {
      const trainer: Trainer = { name: '', nicknames: [] };
      const student: Student = { number: 0, name: '', nicknames: [] };
      expect(() => createCleaning(trainer, [student], '@treino_bot')).toThrow(new Error('the username of the bot is not allowed'));
      expect(() => createCleaning(trainer, [student], BOT)).toThrow(new Error('a student has the number 0, which is not a whole number above zero'));
      expect(() => createCleaning(trainer, [ANA, { ...student, number: 7 }], BOT)).toThrow(new Error('two students have the number 7'));
      expect(refusalOf([{ ...student, number: 7 }], trainer)).toEqual(refused({ student: null, what: 'name', place: null, reason: 'empty' }));
    });
  });

  // S32: an error can end in a log.
  it('has an error of its own class, and nothing of the names is in what is printed for it', () => {
    const students: Student[] = [
      { number: 7, name: 'Zuleica Teste', nicknames: ['Zuca', '@zu_fit', 'Segredo 2'] },
      { number: 8, name: 'Quitéria Prova', nicknames: ['Quiti', '@quiti_exemplo'] },
    ];
    const error = errorOf(students);
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(RefusedError);

    const printed = inspect(error, { showHidden: true, depth: null });
    expect(printed).toContain('student 7: nicknames[2] is refused, reason: sign');
    const secrets = ['Segredo', 'Léo', 'Martins', 'Zuleica', 'Teste', 'Zuca', 'zu_fit', 'Quitéria', 'Prova', 'Quiti', 'quiti_exemplo'];
    expect(secrets.filter((secret) => printed.includes(secret))).toEqual([]);
  });

  // S49: with the number and the place, the bot can leave the nickname out and start.
  it('is accepted after the refused nickname is taken out, and the other nicknames are still found', () => {
    const students: Student[] = [BRUNO, { ...ANA, nicknames: ['Aninha', 'Bia 2', '@ana_souza'] }];
    const { student, place } = refusalOf(students);
    const rest = students.map((one) => (
      one.number === student ? { ...one, nicknames: one.nicknames.filter((_nickname, index) => index !== place) } : one
    ));
    const { clean } = chatWith(rest, [7]);
    expect(clean('a Aninha não vai')).toEqual(result('a Aluno7 não vai'));
    expect(clean('oi @ana_souza')).toEqual(result('oi Aluno7'));
  });

  it('can be the same nickname and the same username for two people, and then both are possible', () => {
    const { clean } = chatWith([
      { number: 7, name: 'Zuleica Teste', nicknames: ['Bia', '@zu_fit'] },
      { number: 9, name: 'Quitéria Prova', nicknames: ['Bia', '@zu_fit'] },
    ], [7, 9]);
    const both = ['Aluno7', 'Aluno9'];
    expect(clean('a Bia 2 e @zu_fit')).toEqual(result('a [removido] 2 e [removido]', both, both));
  });

  describe('with random texts', () => {
    // No list and no name in these tests has a word with only these letters.
    const letter = fc.constantFrom('w', 'x', 'y', 'z', 'ý', 'ź');
    const apostrophe = fc.oneof(fc.constant(''), fc.constantFrom("'", '\u2019', '\u2018', '\u00b4', '`'));
    const word = fc.tuple(letter, apostrophe, fc.string({ unit: letter, minLength: 1, maxLength: 5 })).map((parts) => parts.join(''));
    /** What stands before a word, if it is not the first one. */
    const gap = fc.constantFrom(' ', '  ', '-', '--', ' -', '- ');
    const words = fc.array(fc.record({ gap, word }), { minLength: 1, maxLength: 3 });
    const texts = words.map(textOf);

    function textOf(parts: readonly { gap: string; word: string }[]): string {
      return parts.map((part, index) => (index === 0 ? part.word : `${part.gap}${part.word}`)).join('');
    }

    const kinds = [
      { what: 'nickname', place: 0, register: withNickname },
      { what: 'name', place: null, register: withName },
    ] as const;

    it.each(kinds)('is accepted as a $what, and found in a message in capital letters and without its apostrophes too', async ({ register }) => {
      await fc.assert(fc.property(texts, (text) => {
        const { clean } = chatWith([register(text)], [7]);
        for (const written of [text, text.toUpperCase(), text.replace(/['\u2019\u2018\u00b4`]/g, '')]) {
          expect(clean(`oi ${written} vem`)).toEqual(result('oi Aluno7 vem'));
        }
      }));
    });

    it.each(kinds)('is refused as a $what with a digit, another sign or an emoji anywhere in it', async ({ what, place, register }) => {
      const sign = fc.oneof(
        fc.nat(9).map(String),
        fc.constantFrom('.', ',', '_', '/', '(', ')', '+', '&', '#'),
        fc.constantFrom('🌸', '👍', '❤️', '👍🏽'),
      );
      const withSign = fc.tuple(texts, sign).chain(([text, added]) => (
        fc.nat(text.length).map((at) => `${text.slice(0, at)}${added}${text.slice(at)}`)
      ));
      await fc.assert(fc.property(withSign, (text) => {
        expect(refusalOf([register(text)])).toEqual(refused({ student: 7, what, place, reason: 'sign' }));
      }));
    });

    it('is refused as a nickname with a word of one letter before, after or between the others', async () => {
      const single = fc.record({ gap, word: fc.oneof(letter, fc.constant('e')) });
      const withSingle = fc.tuple(words, single).chain(([others, added]) => (
        fc.nat(others.length).map((at) => textOf(others.toSpliced(at, 0, added)))
      ));
      await fc.assert(fc.property(withSingle, (text) => {
        expect(refusalOf([withNickname(text)])).toEqual(refused({ student: 7, what: 'nickname', place: 0, reason: 'one letter' }));
      }));
    });

    it('is accepted as a username in the form of Telegram, and found in a message', async () => {
      const username = fc.oneof(
        fc.stringMatching(/^[A-Za-z]\w{0,31}$/),
        // The words that are refused in a nickname make no difference in a username.
        fc.tuple(fc.constantFrom('aluno', 'Aluna', 'treinador', 'BOT', 'hoje'), fc.stringMatching(/^\w{0,10}$/)).map((parts) => parts.join('')),
      ).filter((text) => text.toLowerCase() !== BOT);
      await fc.assert(fc.property(username, (text) => {
        const { clean } = chatWith([withNickname(`@${text}`)], [7]);
        expect(clean(`oi @${text} vem`)).toEqual(result('oi Aluno7 vem'));
      }));
    });
  });
});

// The tests below are about who is meant. Unless they name other people, the list has one student with the nicknames.
function zuleica(...nicknames: string[]): Student {
  return { number: 7, name: 'Zuleica Teste', nicknames };
}

/** In the chat of this student. */
function chatOf(student: Student) {
  return chatWith([student], [student.number]);
}

describe('a nickname of several words', () => {
  const { clean } = chatOf(zuleica('Dona Zu', 'Bom Dia', 'Dona Dias', 'Zu da Praia'));

  it.each([
    ['a Dona  Zu vem', 'a Aluno7 vem'],
    ['a Dona-Zu vem', 'a Aluno7 vem'],
    ['a dona zu vem', 'a Aluno7 vem'],
    ['o Bom Dia vem', 'o Aluno7 vem'],
    ['a Dona Dias vem', 'a Aluno7 vem'],
    ['a zu da praia vem', 'a Aluno7 vem'],
  ])('is found with its words joined by spaces or a dash: %s', (message, claude) => {
    expect(clean(message)).toEqual(result(claude));
  });

  it.each([
    'a dona.zu vem',
    'a dona_zu vem',
    'a dona   zu vem',
    'bom dia, hoje não vou',
    'Bom dia, hoje não vou',
    'a Dona dias 22 e 24 não vem',
  ])('is not found with other signs, or with a very common last word in small letters: %s', (message) => {
    expect(clean(message)).toEqual(result(message));
  });
});

describe('the first letter of a registered name or nickname', () => {
  const { clean } = chatOf({ number: 7, name: 'marco pires', nicknames: ['vi'] });

  it('counts as a capital, so the word in small letters stays', () => {
    expect(clean('não vi a mensagem, eu marco')).toEqual(result('não vi a mensagem, eu marco'));
  });

  it('counts as a capital, so the word with a capital is the name', () => {
    expect(clean('a Vi não vem, o Marco vem')).toEqual(result('a Aluno7 não vem, o Aluno7 vem'));
  });
});

describe('a name that is registered in capital letters', () => {
  it('is found with one capital letter, and in capital letters', () => {
    const { clean } = chatOf({ number: 7, name: 'MARCO PIRES', nicknames: ['DÊ'] });
    expect(clean('o Marco não vem, a Dê vem, o MARCO vem')).toEqual(result('o Aluno7 não vem, a Aluno7 vem, o Aluno7 vem'));
  });

  it('is the person, and not a health detail', () => {
    const { clean } = chatOf({ number: 7, name: 'DORES PRADO', nicknames: [] });
    expect(clean('a Dores não vem')).toEqual(result('a Aluno7 não vem'));
  });
});

describe('words in small letters', () => {
  it.each([
    ['Bia Dois', 'a Bia dois dias por semana', 'a Aluno7 dois dias por semana'],
    ['Bia Dois', 'a Bia Dois não vem', 'a Aluno9 não vem'],
    ['Seu Zé', 'qual seu horário?', 'qual seu horário?'],
    ['Seu Zé', 'o seu Zé não vem', 'o Aluno9 não vem'],
    ['Ti', 'pago pra ti amanhã', 'pago pra ti amanhã'],
  ])('beside the nickname %s: %s', (nickname, message, claude) => {
    const { clean } = chatWith([
      { number: 7, name: 'Quitéria Prova', nicknames: ['Bia'] },
      { number: 9, name: 'Zuleica Teste', nicknames: [nickname] },
    ], [7, 9]);
    expect(clean(message)).toEqual(result(claude));
  });
});

describe('a very common word that is a surname', () => {
  it('stays in small letters after the first name', () => {
    const { clean } = chatOf({ number: 7, name: 'Ana Faria', nicknames: [] });
    expect(clean('a Ana faria hoje às 18h')).toEqual(result('a Aluno7 faria hoje às 18h'));
  });

  it.each([
    ['@Ana dias 22 e 24 não vem', 'Aluno7 dias 22 e 24 não vem'],
    ['@Ana Dias não vem', 'Aluno7 não vem'],
  ])('counts after an @ only with a capital letter: %s', (message, claude) => {
    expect(chat('Ana').clean(message)).toEqual(result(claude));
  });
});

describe('a short form next to a number', () => {
  it.each([
    ['paguei RS 500', 'paguei [removido] 500'],
    ['paguei Rs 500', 'paguei [removido] 500'],
    ['o RS não vem', 'o [removido] não vem'],
  ])('is hidden wherever it stands, with the student who can be meant: %s', (message, claude) => {
    expect(chatOf(zuleica('RS')).clean(message)).toEqual(result(claude, ['Aluno7']));
  });

  it('stays in small letters', () => {
    expect(chatOf(zuleica('RS')).clean('paguei rs 500')).toEqual(result('paguei rs 500'));
  });

  it.each(wordsOf('Short forms next to numbers'))('is never the name of a student from another group: %s', (word) => {
    const written = word.toUpperCase();
    const { clean } = chatWith([{ number: 1, name: 'Quitéria Prova', nicknames: [] }, zuleica(written)], [1]);
    expect(clean(`oi ${written} 500`)).toEqual(result(`oi ${written} 500`));
  });
});

describe('a body part that is a nickname', () => {
  const { clean } = chatOf({ number: 9, name: 'Zuleica Teste', nicknames: ['Cabeça', 'Pê'] });

  it.each([
    ['tô com dor de cabeça, não vou', 'tô com [SAUDE], não vou'],
    ['machuquei o pé, não vou hoje', '[SAUDE], não vou hoje'],
    ['treino em pé hoje', 'treino em pé hoje'],
    ['o Cabeça tá com dor, não vem', 'o Aluno9, não vem'],
    ['a Pê não vem', 'a Aluno9 não vem'],
  ])('is the name only if it is written like the name: %s', (message, claude) => {
    expect(clean(message)).toEqual(result(claude));
  });

  it('is hidden with the student who can be meant at the start of a sentence', () => {
    expect(clean('Cabeça doendo, não vou')).toEqual(result('[removido], não vou', ['Aluno9']));
  });
});

// S52: the group of Ana, and the nickname of a student from another group.
describe('a nickname from another group', () => {
  const carlos: Student = { number: 8, name: 'Carlos Lima', nicknames: ['Carlinhos', 'Foguete', 'Falto', 'Dona Zu'] };

  /** In the group of Ana, where student 8 is not. */
  function inGroupOfAna(student: Student) {
    return chatWith([ANA, student], [7]);
  }

  it.each([
    'hoje falto',
    'Falto hoje',
    'oi! Falto hoje',
    'o foguete cancelou',
    'Foguete cancelou',
    'oi\nFoguete cancelou',
  ])('stays if it is not clearly the name: %j', (message) => {
    expect(inGroupOfAna(carlos).clean(message)).toEqual(result(message));
  });

  it.each([
    ['o Foguete cancelou', 'o [removido] cancelou'],
    ['hoje, Foguete cancelou', 'hoje, [removido] cancelou'],
    ['o FOGUETE cancelou', 'o [removido] cancelou'],
    ['o carlinhos cancelou', 'o [removido] cancelou'],
    ['Carlinhos cancelou', '[removido] cancelou'],
    ['a dona zu cancelou', 'a [removido] cancelou'],
    ['Dona zu cancelou', '[removido] cancelou'],
    ['o carlos cancelou', 'o [removido] cancelou'],
    ['Carlos cancelou', '[removido] cancelou'],
    ['o carlos lima cancelou', 'o [removido] cancelou'],
    ['oi @foguete', 'oi [removido]'],
  ])('is hidden without possible people: %s', (message, claude) => {
    expect(inGroupOfAna(carlos).clean(message)).toEqual(result(claude, []));
  });

  const clearly: [string, string][] = [
    ['Carlos Lima', 'Carlão'],
    ['Daniel Lima', 'Dan'],
    ['José Carlos Lima', 'Carlinhos'],
    ['Fernanda Lima', 'Nanda'],
    ['Antônio Lima', 'Toninho'],
    ['Conceição Lima', 'Ceiça'],
    ['Eva Lima', 'Evinha'],
    ['Ivo Lima', 'Ivinho'],
    ...wordsOf('Usual nicknames').map((word): [string, string] => ['Wyk Wyk', capital(word)]),
  ];

  it.each(clearly)('is clearly a name, for %s with the nickname %s', (name, nickname) => {
    const { clean } = inGroupOfAna({ number: 8, name, nicknames: [nickname] });
    expect(clean(`o ${nickname.toLowerCase()} cancelou`)).toEqual(result('o [removido] cancelou', []));
    expect(clean(`${nickname} cancelou`)).toEqual(result('[removido] cancelou', []));
  });

  it.each([
    ['Carlos Lima', 'Caco'],
    ['Rita Lima', 'Ri'],
    ['Eva Lima', 'Xeva'],
    ['Ivone Lima', 'Ivinha'],
    ['Nair Lima', 'Xainha'],
    ['Marina Lima', 'Mar'],
    ['Valéria Lima', 'Vale'],
  ])('stays in small letters if it is not clearly a name, for %s with the nickname %s', (name, nickname) => {
    const { clean } = inGroupOfAna({ number: 8, name, nicknames: [nickname] });
    const message = `o ${nickname.toLowerCase()} cancelou`;
    expect(clean(message)).toEqual(result(message));
  });

  it('wins with two words over the first name of a student of the group', () => {
    const { clean } = inGroupOfAna({ number: 12, name: 'Ana Lima', nicknames: ['Ana Loira'] });
    expect(clean('a ana loira cancelou hoje')).toEqual(result('a [removido] cancelou hoje', []));
  });

  it.each([
    ['hoje falto', 'hoje Aluno8'],
    ['o carlinhos cancelou', 'o Aluno8 cancelou'],
    ['Carlinhos cancelou', 'Aluno8 cancelou'],
    ['a dona zu cancelou', 'a Aluno8 cancelou'],
  ])('is the code name in the group of its owner: %s', (message, claude) => {
    expect(chatWith([ANA, carlos], [8]).clean(message)).toEqual(result(claude));
  });
});

describe('a very common word that is the name of a student from another group', () => {
  it.each(['Vi a mensagem, hoje não vou', 'Marco sexta às 19h'])('stays at the start of a sentence: %s', (message) => {
    expect(chat('Ana').clean(message)).toEqual(result(message));
  });

  it('is hidden with a capital letter in the middle of a sentence', () => {
    expect(chat('Ana').clean('o Marco não vai')).toEqual(result('o [removido] não vai', []));
  });
});

// `naum` is a way to write "não".
describe('a student called Naum', () => {
  const { clean } = chatOf({ number: 7, name: 'Naum Teste', nicknames: [] });

  it.each([
    ['naum vou hoje', 'naum vou hoje'],
    ['o Naum não vem', 'o Aluno7 não vem'],
  ])('is the name only with a capital letter: %s', (message, claude) => {
    expect(clean(message)).toEqual(result(claude));
  });

  it('is hidden with the student who can be meant at the start of a sentence', () => {
    expect(clean('Naum vou hoje')).toEqual(result('[removido] vou hoje', ['Aluno7']));
  });
});

// S48
describe('an apostrophe', () => {
  const dAngelo: Student = { number: 20, name: "D'Angelo Souza", nicknames: [] };
  const angelo: Student = { number: 21, name: 'Angelo Lima', nicknames: [] };
  const dana: Student = { number: 24, name: 'Dana Reis', nicknames: [] };

  it.each([
    ["o D'Angelo não vem", 'o Aluno20 não vem'],
    ['o D\u2019Angelo Souza não vem', 'o Aluno20 não vem'],
    ['o Dangelo não vem', 'o Aluno20 não vem'],
    ['o DANGELO SOUZA vem', 'o Aluno20 vem'],
    ['o Angelo não vem', 'o Aluno21 não vem'],
    ["a aula d'Angelo", 'a aula Aluno20'],
    ["a aula d'Angelo Lima", 'a aula Aluno21'],
    ['nota D no treino', 'nota D no treino'],
  ])("tells D'Angelo and Angelo apart: %s", (message, claude) => {
    expect(chatWith([dAngelo, angelo], [20, 21]).clean(message)).toEqual(result(claude));
  });

  describe.each([
    ['a chat with both', [7, 24]],
    ['a chat with only Ana', [7]],
  ])('before the name Ana, in %s', (_what, here) => {
    it.each([
      ["a aula d'Ana hoje", "a aula d'Aluno7 hoje"],
      ['a aula d\u2019Ana hoje', 'a aula d\u2019Aluno7 hoje'],
    ])('ends a word, so it is not about Dana: %s', (message, claude) => {
      expect(chatWith([ANA, dana], here).clean(message)).toEqual(result(claude));
    });
  });

  it('in a message is not a name that was registered without one', () => {
    const { clean } = chatOf({ number: 7, name: 'Dangelo Reis', nicknames: [] });
    expect(clean("o D'Angelo não vem")).toEqual(result("o D'Angelo não vem"));
  });

  it.each([
    ['U+2018', '\u2018'],
    ['U+00B4', '\u00b4'],
    ['U+0060', '\u0060'],
  ])('can be written as %s, in a registered name and in a message', (_name, sign) => {
    const { clean } = chatOf({ number: 20, name: `D${sign}Angelo Souza`, nicknames: [] });
    expect(clean(`o D${sign}Angelo não vem`)).toEqual(result('o Aluno20 não vem'));
    expect(clean(`oi d${sign}Treinador`)).toEqual(result(`oi d${sign}treinador`));
  });

  it.each([
    ["a mochila d'Ana", "a mochila d'Aluno7"],
    ["Ana's treino", "Aluno7's treino"],
    ["oi d'Treinador, hoje não vou", "oi d'treinador, hoje não vou"],
    ['oi Treinador\u2019s', 'oi treinador\u2019s'],
  ])('ends a word next to a name or the word Treinador: %s', (message, claude) => {
    expect(chat('Ana').clean(message)).toEqual(result(claude));
  });

  it('ends a word before a typed code name', () => {
    expect(chat('Ana').clean("oi x'Aluno9 vem")).toEqual(result("oi x'[removido] vem", []));
  });
});
