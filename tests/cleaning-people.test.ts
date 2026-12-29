// Who is meant in a message: names, hidden people, typed code names, the way back to a person, and failures.
// These tests pass before the rules for health, numbers and addresses exist. So no message in this file has a health
// word, a long number, a link or an email. The two exceptions say why.
import { inspect } from 'node:util';
import * as fc from 'fast-check';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { alreadyCleaned, createCleaning, toReaderChat, type CleanedChat, type Student, type Trainer } from '../src/cleaning/clean.ts';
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
    ['(oi) Vi não vai', '(oi) Aluno16 não vai'],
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
    ['Vi a mensagem, hoje não vou', '[removido] a mensagem, hoje não vou'],
    ['a Vi não vai', 'a [removido] não vai'],
  ])('is nobody of this chat if the person is in another group: %s', (message, claude) => {
    expect(chat('Ana').clean(message)).toEqual(result(claude, []));
  });

  it.each(wordsOf('Very common words'))('counts only if it is written exactly like the nickname: %s', (word) => {
    const named = chatWith([{ number: 7, name: 'Zuleica Teste', nicknames: [capital(word)] }], [7]);
    const unnamed = chatWith([{ number: 7, name: 'Zuleica Teste', nicknames: [] }], [7]);
    expect(named.clean(`oi ${capital(word)}`)).toEqual(result('oi Aluno7'));
    // The word `dores` is also a health word. So this compares two results, and does not say what the result is.
    expect(named.clean(`oi ${word}`)).toEqual(unnamed.clean(`oi ${word}`));
  });
});

describe('an ordinary word that is also a name', () => {
  it.each(wordsOf('Ordinary words'))('counts for another group only with a capital letter: %s', (word) => {
    const quiteria: Student = { number: 1, name: 'Quitéria Teste', nicknames: [] };
    const named = chatWith([quiteria, { number: 7, name: 'Zuleica Teste', nicknames: [capital(word)] }], [1]);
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

  it('can begin with an underscore', () => {
    const { clean } = chatWith([{ number: 7, name: 'Zuleica Teste', nicknames: ['@_zu'] }], [7]);
    expect(clean('oi @_zu')).toEqual(result('oi Aluno7'));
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

  it.each(['', '@treino_bot', 'treino bot', ' treino_bot'])('stops the bot at the start if it is "%s"', (username) => {
    expect(() => createCleaning(LEO, [ANA], username)).toThrow(NOT_ALLOWED);
  });

  it('can have capital letters, and is found in any spelling', () => {
    expect(createCleaning(LEO, [ANA], 'Treino_Bot').clean('@treino_BOT vem', [7])).toEqual(result('bot vem'));
  });

  it('is allowed if it has only the letters a to z, digits and underscores', async () => {
    await fc.assert(fc.property(fc.stringMatching(/^\w{1,32}$/), (username) => {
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

describe('a nickname with signs', () => {
  const students: Student[] = [{ number: 7, name: 'Zuleica Teste', nicknames: ['J.P.', 'ju_fit', 'Dona Zu'] }];

  it.each([
    ['o J.P. não vem', 'o Aluno7. não vem'],
    ['a ju_fit vem', 'a Aluno7 vem'],
    ['a Dona  Zu vem', 'a Aluno7 vem'],
    ['a Dona-Zu vem', 'a Aluno7 vem'],
  ])('is found as it was registered: %s', (message, claude) => {
    expect(chatWith(students, [7]).clean(message)).toEqual(result(claude));
  });

  it.each(['o JP vem', 'o J P vem', 'o J-P vem', 'a ju fit vem', 'a dona.zu vem', 'a dona_zu vem'])('is not found with other signs: %s', (message) => {
    expect(chatWith(students, [7]).clean(message)).toEqual(result(message));
  });
});

// Only the whole nickname counts. So `R` alone is not the nickname `R9`, and nothing of `R9` is left where it is found.
describe('a nickname that begins or ends with digits', () => {
  const students: Student[] = [BRUNO, { number: 9, name: 'Zuleica Teste', nicknames: ['R9', '2Zu', 'Bia 2'] }];

  it.each(['paguei R$ 500', 'a Zu não vem', 'a Bia não vem'])('is not found without its digits: %s', (message) => {
    expect(chatWith(students, [8, 9]).clean(message)).toEqual(result(message));
  });

  it('is not found without its digits if the student is in another group', () => {
    expect(chatWith(students, [8]).clean('paguei R$ 500')).toEqual(result('paguei R$ 500'));
  });

  it.each([
    ['o R9 não vem', 'o Aluno9 não vem'],
    ['o r9 não vem', 'o Aluno9 não vem'],
    ['a 2Zu não vem', 'a Aluno9 não vem'],
    ['a Bia 2 não vem', 'a Aluno9 não vem'],
  ])('is replaced together with its digits: %s', (message, claude) => {
    expect(chatWith(students, [8, 9]).clean(message)).toEqual(result(claude));
  });

  it('is hidden together with its digits if the student is in another group', () => {
    expect(chatWith(students, [8]).clean('o R9 não vem')).toEqual(result('o [removido] não vem', []));
  });

  it('is told apart from a first name with the same letters', () => {
    const { clean } = chatWith([{ number: 19, name: 'Bia da Silva', nicknames: [] }, ...students], [9, 19]);
    expect(clean('a Bia não vem')).toEqual(result('a Aluno19 não vem'));
    expect(clean('a Bia 2 não vem')).toEqual(result('a Aluno9 não vem'));
  });

  describe('with any letters and digits', () => {
    // No word of the lists, and no name in these tests, has only these letters. The numbers are too short to be hidden.
    const letters = fc.stringMatching(/^[kwxyz]{1,6}$/);
    const digits = fc.stringMatching(/^\d{1,3}$/);
    const space = fc.constantFrom('', ' ');
    const nicknames = fc.record({ letters, digits, space, isAtEnd: fc.boolean() }).map((parts) => ({
      letters: parts.letters,
      nickname: parts.isAtEnd ? `${parts.letters}${parts.space}${parts.digits}` : `${parts.digits}${parts.space}${parts.letters}`,
    }));

    function chatWithNickname(nickname: string) {
      return chatWith([{ number: 7, name: 'Quitéria Teste', nicknames: [nickname] }], [7]);
    }

    it('is not found without its digits', async () => {
      await fc.assert(fc.property(nicknames, ({ letters: withoutDigits, nickname }) => {
        const message = `oi ${withoutDigits} vem`;
        expect(chatWithNickname(nickname).clean(message)).toEqual(result(message));
      }));
    });

    it('is replaced together with its digits', async () => {
      await fc.assert(fc.property(nicknames, ({ nickname }) => {
        expect(chatWithNickname(nickname).clean(`oi ${nickname} vem`)).toEqual(result('oi Aluno7 vem'));
      }));
    });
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
  /** The text of the error that createCleaning throws. */
  function errorOf(trainer: Trainer, students: readonly Student[]): string {
    try {
      createCleaning(trainer, students, BOT);
    } catch (error) {
      if (error instanceof Error) return error.message;
      throw error;
    }
    throw new Error('createCleaning accepted the list');
  }

  function withNickname(nickname: string): Student {
    return { ...BRUNO, nicknames: [nickname] };
  }

  const mistakes: { what: string; trainer?: Trainer; students: Student[]; error: string }[] = [
    { what: 'an empty name of the trainer', trainer: { ...LEO, name: '' }, students: [ANA, BRUNO], error: 'the trainer has no name' },
    { what: 'an empty name of a student', students: [ANA, { ...BRUNO, name: '' }], error: 'student 8 has no name' },
    { what: 'a name without a letter', students: [ANA, { ...BRUNO, name: '12' }], error: 'student 8 has no name' },
    { what: 'a nickname @7 of the trainer', trainer: { ...LEO, nicknames: ['@7'] }, students: [ANA, BRUNO], error: 'the trainer has a nickname without a letter' },
    { what: 'a nickname @7 of a student', students: [ANA, withNickname('@7')], error: 'student 8 has a nickname without a letter' },
    ...['Aluno', 'Aluna', 'Aluno7', 'treinador', 'BOT', '@Treinador'].map((nickname) => (
      { what: `the nickname ${nickname}`, students: [ANA, withNickname(nickname)], error: 'student 8 has a nickname that is not allowed' }
    )),
    { what: 'a number that is there twice', students: [ANA, BRUNO, { number: 7, name: 'Carla Reis', nicknames: [] }], error: 'two students have the number 7' },
    ...[0, -1, 1.5].map((number) => (
      { what: `the number ${String(number)}`, students: [ANA, { ...BRUNO, number }], error: `a student has the number ${String(number)}, which is not a whole number above zero` }
    )),
  ];

  it.each(mistakes)('stops the bot at the start, with the number and without a name: $what', ({ trainer = LEO, students, error }) => {
    const found = errorOf(trainer, students);
    expect(found).toBe(error);
    const names = ['Léo', 'Martins', 'Ana', 'Souza', 'Dias', 'Aninha', 'ana_souza', 'Bruno', 'Lima', 'Carla', 'Reis'];
    expect(names.filter((name) => found.includes(name))).toEqual([]);
  });

  it('is not the nickname Treinador for the trainer', () => {
    const { clean } = createCleaning({ ...LEO, nicknames: ['Treinador'] }, [ANA], BOT);
    expect(clean('Treinador, a Ana não vai', [7])).toEqual(result('treinador, a Aluno7 não vai'));
  });
});
