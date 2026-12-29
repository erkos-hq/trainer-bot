// Health details: the words of the lists in the design, what is hidden together with them, and the saved version.
// These tests pass before the rules for numbers, links and emails exist. So no message in this file needs one of them.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chat, resultOf, rowsOf, wordsOf } from './spec-0026.ts';

const HEALTH_LISTS = ['Health words: illnesses', 'Health words: symptoms and injuries', 'Health words: pregnancy and cycle', 'Health words: care'];
const HEALTH_WORDS = HEALTH_LISTS.flatMap(wordsOf);
const PHRASES = wordsOf('Phrases');

/** `doído` and `doída` are health words. Without the accent they are ordinary words, as in `tô doida pra treinar`. */
const ORDINARY_WITHOUT_ACCENT = ['doido', 'doida'];

/** Small letters without accents. This also makes a c of every ç. */
function plain(text: string): string {
  return text.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
}

describe('the messages of the feature file: A health detail', () => {
  it.each(rowsOf('A health detail'))('$name: $message', (row) => {
    expect(resultOf(row)).toEqual(row);
  });
});

describe.each([...HEALTH_LISTS, 'Phrases'])('the list "%s"', (list) => {
  it.each(wordsOf(list))('hides "%s", also in capital letters', (word) => {
    const { text } = chat('Ana');
    expect(text(`hoje ${word} sim`)).toBe('hoje [SAUDE] sim');
    expect(text(`hoje ${word.toUpperCase()} sim`)).toBe('hoje [SAUDE] sim');
  });

  it.each(wordsOf(list).filter((word) => !ORDINARY_WITHOUT_ACCENT.includes(plain(word))))('hides "%s" without its accents', (word) => {
    expect(chat('Ana').text(`hoje ${plain(word)} sim`)).toBe('hoje [SAUDE] sim');
  });
});

describe('the health words doído and doída', () => {
  it.each(ORDINARY_WITHOUT_ACCENT)('stay without the accent, because "%s" is an ordinary word', (word) => {
    expect(chat('Ana').text(`hoje ${word} sim`)).toBe(`hoje ${word} sim`);
  });

  it('are hidden if the accent is a separate character', () => {
    expect(chat('Ana').text('hoje doi\u0301da sim')).toBe('hoje [SAUDE] sim');
  });
});

describe('the list "Only with a body part"', () => {
  it.each(wordsOf('Only with a body part'))('keeps "%s" alone, and hides it together with a body part', (word) => {
    const { text } = chat('Ana');
    expect(text(`hoje ${word} sim`)).toBe(`hoje ${word} sim`);
    expect(text(`${word} joelho`)).toBe('[SAUDE]');
  });
});

describe('the list "Body parts"', () => {
  it.each(wordsOf('Body parts'))('keeps "%s" alone, and hides it together with a health word', (word) => {
    const { text } = chat('Ana');
    expect(text(`hoje ${word} sim`)).toBe(`hoje ${word} sim`);
    expect(text(`dor ${word}`)).toBe('[SAUDE]');
  });
});

describe('the list "Sides"', () => {
  it.each(wordsOf('Sides'))('keeps "%s" alone, and hides it after a body part that hurts', (word) => {
    const { text } = chat('Ana');
    expect(text(`hoje ${word} sim`)).toBe(`hoje ${word} sim`);
    expect(text(`dor no joelho ${word}`)).toBe('[SAUDE]');
  });
});

describe('the list "Linking words"', () => {
  it.each(wordsOf('Linking words'))('connects a health word and a body part with "%s"', (word) => {
    expect(chat('Ana').text(`dor ${word} joelho`)).toBe('[SAUDE]');
  });
});

// S45: a health detail must not reach Claude because another word stands inside it. `e` is the one linking word that
// cannot stand inside a phrase.
describe('a linking word inside a phrase', () => {
  const INSIDE = wordsOf('Linking words').filter((word) => word !== 'e');

  it.each(INSIDE)('belongs to the health detail: "%s"', (word) => {
    expect(chat('Ana').text(`hoje passando ${word} mal sim`)).toBe('hoje [SAUDE] sim');
  });

  it('can be one of several', async () => {
    const { text } = chat('Ana');
    await fc.assert(fc.property(fc.array(fc.constantFrom(...INSIDE), { minLength: 1, maxLength: 5 }), (words) => {
      expect(text(`hoje passando ${words.join(' ')} mal sim`)).toBe('hoje [SAUDE] sim');
    }));
  });

  it('cannot be "e", also not together with others', async () => {
    const { text } = chat('Ana');
    const some = fc.array(fc.constantFrom(...INSIDE), { maxLength: 3 });
    await fc.assert(fc.property(some, some, (before, after) => {
      const message = `hoje passando ${[...before, 'e', ...after].join(' ')} mal sim`;
      expect(text(message)).toBe(message);
    }));
  });

  it.each([
    ['minha pressão tá muito alta hoje', 'minha [SAUDE] hoje'],
    ['tá doendo um pouco o joelho', 'tá [SAUDE]'],
    ['dor leve hoje', '[SAUDE] leve hoje'],
    ['lesão (joelho direito)', '[SAUDE] (joelho direito)'],
  ])('is hidden only where it belongs to the detail: %s', (message, claude) => {
    expect(chat('Ana').text(message)).toBe(claude);
  });

  it.each([
    'treino leve de joelho',
    'posso pegar leve no peito',
    'passei e mal cheguei',
    'passando, muito mal',
    'passando muito, mal',
    'torci ontem o tornozelo',
  ])('is no health detail: %s', (message) => {
    expect(chat('Ana').text(message)).toBe(message);
  });
});

describe('where a health detail begins and ends', () => {
  it.each([
    ['has the body parts before and after the health word', 'meu joelho dói e o ombro', 'meu [SAUDE]'],
    ['has the body part after a phrase', 'passei mal do estômago hoje', '[SAUDE] hoje'],
    ['goes on after two spaces', 'dor  no joelho', '[SAUDE]'],
    ['goes on after a dash', 'dor-no-joelho', '[SAUDE]'],
    ['does not begin with a side', 'lado direito dor', 'lado direito [SAUDE]'],
    ['ends at a comma', 'dor, joelho não', '[SAUDE], joelho não'],
    ['ends at a full stop', 'dor. joelho não', '[SAUDE]. joelho não'],
    ['ends at a line break', 'dor\njoelho não', '[SAUDE]\njoelho não'],
    ['ends at three spaces', 'dor   joelho não', '[SAUDE]   joelho não'],
    ['ends at any other word', 'dor hoje joelho não', '[SAUDE] hoje joelho não'],
  ])('%s: %j', (_what, message, claude) => {
    expect(chat('Ana').text(message)).toBe(claude);
  });

  it.each([
    ['a body part without a health word', 'treino de joelho'],
    ['a word that needs a body part and has none', 'o app travou'],
    ['a longer word with a health word in it', 'o computador novo'],
    ['the words of a phrase that do not belong together', 'passei, mal cheguei'],
  ])('is not at %s: %s', (_what, message) => {
    expect(chat('Ana').text(message)).toBe(message);
  });
});

describe('a name that is also a health word', () => {
  it('is a health detail if it is not written like the name', () => {
    const { text, save } = chat('Dores');
    expect(text('dores no joelho')).toBe('[SAUDE]');
    expect(save('dores no joelho')).toBe('[removido]');
  });

  it('is the person if it is written like the name', () => {
    const { text, save } = chat('Dores');
    expect(text('a Dores não vai')).toBe('a Aluno18 não vai');
    expect(save('a Dores não vai')).toBe('a Dores não vai');
  });
});

// S26: a health detail that is written in an unusual way.
describe('a health detail in unusual characters', () => {
  it.each([
    ['U+200B inside', 'DEN\u200bGUE'],
    ['styled letters', '\u{1d41d}\u{1d41e}\u{1d427}\u{1d420}\u{1d42e}\u{1d41e}'],
    ['c in place of ç, and no accent', 'injecao'],
    ['the accent as a separate character', 'co\u0301lica'],
    ['the accent as a separate character after a styled letter', '\u{1d41c}\u{1d428}\u0301\u{1d425}\u{1d422}\u{1d41c}\u{1d41a}'],
    ['U+200B before the separate accent', 'co\u200b\u0301lica'],
    ['U+00A0 between the words', 'dor\u00a0no\u00a0joelho'],
    ['the dash U+2011 between the words', 'raio\u2011x'],
  ])('is hidden with %s', (_what, detail) => {
    expect(chat('Ana').text(`hoje ${detail} sim`)).toBe('hoje [SAUDE] sim');
  });
});

// S30: somebody who reads the saved texts must not see who is ill.
describe('the saved version', () => {
  it('has [removido] in place of a health detail', () => {
    const { text, save } = chat('Ana');
    expect(text('estou com dor no joelho, não vou')).toBe('estou com [SAUDE], não vou');
    expect(save('estou com dor no joelho, não vou')).toBe('estou com [removido], não vou');
  });

  it('never has a health word, a phrase or another placeholder, whatever the message is made of', async () => {
    const forbidden = new Set(HEALTH_WORDS.flatMap((word) => [word, plain(word)]).filter((word) => !ORDINARY_WITHOUT_ACCENT.includes(word)));
    const forbiddenPhrases = PHRASES.flatMap((phrase) => [phrase, plain(phrase)]);
    // These words are in no list for health, so they have to stay. The other ones can be hidden with a health word.
    const staying = ['hoje', 'não', 'vou', 'treino', 'amanhã'];
    const part = fc.oneof(
      fc.constantFrom(...HEALTH_WORDS, ...PHRASES),
      fc.constantFrom('Ana', 'Aninha', 'Léo', 'Bruno', 'Dores', 'Vitória'),
      fc.constantFrom(...staying, 'joelho', 'e', 'com'),
    );
    const { clean, save } = chat('Ana');

    await fc.assert(fc.property(fc.array(part, { minLength: 1, maxLength: 12 }), (parts) => {
      const message = parts.join(' ');
      // Without this line, a cleaning that always stops with an error would pass.
      expect(clean(message)).toMatchObject({ cleaned: true });
      const saved = save(message);
      const words = saved.toLowerCase().match(/\p{L}+/gu) ?? [];
      const spaced = ` ${words.join(' ')} `;
      expect(words.filter((word) => forbidden.has(word))).toEqual([]);
      expect(forbiddenPhrases.filter((phrase) => spaced.includes(` ${phrase} `))).toEqual([]);
      expect(saved.replaceAll('[removido]', '')).not.toMatch(/[[\]]/);
      expect(words.filter((word) => staying.includes(word))).toEqual(parts.filter((word) => staying.includes(word)));
    }));
  });
});
