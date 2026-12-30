// Numbers, links, emails and codes, the ordinary messages that must not change, the known mistakes and gaps, and speed.
// All data is invented: emails end with example.com or .test, or have no ending, and the CPF numbers in the examples have
// wrong check digits.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chat, resultOf, resultsAfter, rowsOf, wordsOf } from './spec-0026.ts';

describe.each(['A fixed format', 'An ordinary message', 'Known mistake', 'Known gap', 'The word directly after'])('the messages of the feature file: %s', (scenario) => {
  it.each(rowsOf(scenario))('$name: $message', (row) => {
    expect(resultOf(row)).toEqual(row);
  });
});

// The tables with results in the design. Each title names the rules and the risks that its rows show.
describe.each(['The rules N1 to N5, L1 and S42', 'The rules W1 to W6, L2 and L3', 'S41 and W4'])('%s', (title) => {
  it.each(resultsAfter(title))('$text', ({ text, claude }) => {
    expect(chat('Ana').text(text)).toBe(claude);
  });
});

/** Random digits. */
function digits(minLength: number, maxLength = minLength): fc.Arbitrary<string> {
  return fc.string({ unit: fc.nat({ max: 9 }).map(String), minLength, maxLength });
}

/** A number from `min` to `max`, with a zero before it if it has only one digit. */
function twoDigits(min: number, max: number): fc.Arbitrary<string> {
  return fc.integer({ min, max }).map((value) => String(value).padStart(2, '0'));
}

// S26: a number that is written in an unusual way.
describe('a number in unusual characters', () => {
  /** The same text with the digits of another block of Unicode, which begins with this zero. */
  function withDigitsFrom(zero: number, text: string): string {
    return text.replace(/\d/g, (digit) => String.fromCodePoint(zero + Number(digit)));
  }

  it.each([
    ['a CPF with U+200B inside', 'anota 123.4\u200b56.789-00 hoje'],
    ['a CPF with U+200D inside', 'anota 123.4\u200d56.789-00 hoje'],
    ['a CPF in full-width digits', withDigitsFrom(0xff10, 'anota 123.456.789-00 hoje')],
    ['a CPF in styled digits', withDigitsFrom(0x1d7ce, 'anota 123.456.789-00 hoje')],
    ['a phone number in full-width digits', withDigitsFrom(0xff10, 'anota (11) 98765-4321 hoje')],
    ['a CPF with U+00A0 between its groups', 'anota 123\u00a0456\u00a0789\u00a000 hoje'],
    ['a CPF with U+00A0 before it', 'anota\u00a0123.456.789-00 hoje'],
    ['a phone number with U+00A0 inside', 'anota (11)\u00a098765-4321 hoje'],
    ['a phone number with U+00A0 before it', 'anota\u00a0(11) 98765-4321 hoje'],
    ['a CPF with U+034F inside', 'anota 123.4\u034f56.789-00 hoje'],
    ['a CPF in keycap digits', 'anota 123.456.789-00 hoje'.replace(/\d/g, '$&\ufe0f\u20e3')],
    ['an email with U+FF20', 'anota maria\uff20example.com hoje'],
    ['a phone number with U+2800 in place of each space', 'anota 11\u280098765\u28004321 hoje'],
  ])('is hidden: %s', (_what, message) => {
    expect(chat('Ana').text(message)).toBe('anota [removido] hoje');
  });

  it.each([
    ['U+002D', '\u002d'],
    ['U+2010', '\u2010'],
    ['U+2011', '\u2011'],
    ['U+2012', '\u2012'],
    ['U+2013', '\u2013'],
    ['U+2014', '\u2014'],
    ['U+2015', '\u2015'],
    ['U+2212', '\u2212'],
    ['U+FE63', '\ufe63'],
    ['U+FF0D', '\uff0d'],
  ])('is hidden with the dash %s, and a date stays with a normal dash', (_name, dash) => {
    const { text } = chat('Ana');
    expect(text(`liga 98765${dash}4321 hoje`)).toBe('liga [removido] hoje');
    expect(text(`liga 3333${dash}4444 hoje`)).toBe('liga [removido] hoje');
    expect(text(`cpf 123.456.789${dash}00 hoje`)).toBe('cpf [removido] hoje');
    expect(text(`dia 22${dash}12${dash}2026 viajo`)).toBe('dia 22-12-2026 viajo');
  });
});

describe('an address', () => {
  it.each([
    ['olha Https://exemplo.com/x', 'olha [removido]'],
    ['olha Www.exemplo.com', 'olha [removido]'],
    ['olha LOJA.COM.BR', 'olha [removido]'],
    ['cnpj 12abc34501de35', 'cnpj [removido]'],
    ['chave 123E4567-E12B-12D1-A456-426655440000', 'chave [removido]'],
    ['manda pra Maria@Example.COM', 'manda pra [removido]'],
  ])('is found in capital and in small letters: %s', (message, claude) => {
    expect(chat('Ana').text(message)).toBe(claude);
  });

  it('is hidden as one piece, and a username in it is no hidden person', () => {
    expect(chat('Ana').clean('https://www.tiktok.com/@ana_souza')).toEqual({ cleaned: true, text: '[removido]', hiddenPeople: [] });
  });

  it.each([
    ['\u201cmaria@example.com\u201d', '\u201c[removido]\u201d'],
    ['*maria@example.com*', '*[removido]*'],
    ['_www.exemplo.com_', '_[removido]_'],
    ['maria@example.com👍', '[removido]👍'],
    ['www.exemplo.com/a:b', '[removido]'],
    ['loja.com.br:8080/x', '[removido]'],
    ['chave:pix:maria@example.com', 'chave:pix:[removido]'],
    ['oi\tmaria@example.com\ttchau', 'oi\t[removido]\ttchau'],
    ['olha www.exemplo.com.', 'olha [removido].'],
  ])('is hidden as a whole, and the signs around it stay: %j', (message, claude) => {
    expect(chat('Ana').text(message)).toBe(claude);
  });

  it.each(wordsOf('Endings'))('is hidden if it has a slash and the ending .%s', (ending) => {
    expect(chat('Ana').text(`olha exemplo.${ending}/x hoje`)).toBe('olha [removido] hoje');
  });

  it.each(['3x5@102.5kg', 'treino:peito/costas', 'treino peito.costas/ombro hoje', 'veja example.com hoje'])('is not in the ordinary text: %s', (message) => {
    expect(chat('Ana').text(message)).toBe(message);
  });
});

describe('a CNPJ with letters', () => {
  it('needs right check digits if it is written in one piece', () => {
    expect(chat('Ana').text('anota 12ABC34501DE36 hoje')).toBe('anota 12ABC34501DE36 hoje');
  });

  it('is hidden with its points and its slash, also if the check digits are wrong', () => {
    expect(chat('Ana').text('anota 12.ABC.345/01DE-36 hoje')).toBe('anota [removido] hoje');
  });
});

describe('single digits in a row', () => {
  it.each([
    ['cpf 1 2 3 4 5 6 7 8 9 0 0', 'cpf [removido]'],
    ['1.2.3.4.5.6.7.8.9.0', '[removido]'],
    ['1, 2, 3, 4, 5, 6, 7, 8, 9, 0', '[removido]'],
    ['cpf 1-2-3-4-5-6-7-8-9-0-0', 'cpf [removido]'],
    ['cpf 1/2/3/4/5/6/7/8/9/0/0', 'cpf [removido]'],
    ['cpf 1. 2. 3. 4. 5. 6. 7. 8. 9. 0. 0', 'cpf [removido]'],
  ])('are hidden if there are ten or more: %s', (message, claude) => {
    expect(chat('Ana').text(message)).toBe(claude);
  });

  it.each([
    'dias 1 2 3 4 5 6 7 8 9',
    'dias 1 2 3 4 5 6 7 8 9 10',
    'dias 1/2 3/2 5/2 8/2 9/2',
  ])('stay if there are fewer, or if the signs between them are not the same: %s', (message) => {
    expect(chat('Ana').text(message)).toBe(message);
  });
});

/** A row of the table in the design. `gaps` are the digits after which a sign can stand. `before` is not a digit. */
interface Form { name: string; start: string; length: number; gaps: number[]; signs?: string[]; before?: string }

// S35: a number in one of the listed forms must not get through. `start` keeps a random number from being something that
// has to stay, such as a row of days.
describe('a random number in a listed form', () => {
  const FORMS: Form[] = [
    { name: 'a card with 16 digits', start: '4', length: 16, gaps: [4, 8, 12] },
    { name: 'a card with 15 digits', start: '3', length: 15, gaps: [4, 10] },
    // It has no empty sign: without both gaps it is no card.
    { name: 'a card with 14 digits', start: '3', length: 14, gaps: [4, 10], signs: [' ', '.', '-', '/', '_', '\n', '\t'] },
    { name: 'a CNPJ', start: '', length: 14, gaps: [2, 5, 8, 12] },
    { name: 'a mobile phone with 55', start: '55119', length: 13, gaps: [2, 4, 5, 9] },
    { name: 'a mobile phone with 55, in groups of three', start: '55119', length: 13, gaps: [2, 4, 7, 10] },
    { name: 'a phone with 55', start: '55113', length: 12, gaps: [2, 4, 8] },
    { name: 'a mobile phone with a zero', start: '0119', length: 12, gaps: [1, 3, 4, 8] },
    { name: 'a phone with a zero', start: '0113', length: 11, gaps: [1, 3, 7] },
    { name: 'a CPF', start: '', length: 11, gaps: [3, 6, 9] },
    { name: 'a mobile phone', start: '119', length: 11, gaps: [2, 3, 7] },
    { name: 'a mobile phone, in groups of three', start: '119', length: 11, gaps: [2, 5, 8] },
    { name: 'a phone', start: '113', length: 10, gaps: [2, 6] },
    { name: 'a mobile phone without area code', start: '9', length: 9, gaps: [1, 5] },
    { name: 'a phone without area code', start: '33', length: 8, gaps: [4], signs: ['-'] },
    { name: 'a number of another country', start: '351', length: 12, gaps: [3, 6, 9], signs: ['', ' ', '.', '-', '_', '\n', '\t'], before: '+' },
  ];

  /** The cleaning keeps some numbers on purpose, or a part of them. They are left out here. */
  function canStay(number: string): boolean {
    const groups = number.match(/\d+/g) ?? [];
    // A year, as in 11-9.2020 0000, and a date in one piece, as in 9 22122026.
    const hasYear = groups.some((group) => /^20[23]\d$/.test(group) || /^20[23]\d{5}$/.test(group) || /^\d{4}20[23]\d$/.test(group));
    // Two round amounts, as in 3300-4500. It is enough to look at the first one.
    return hasYear || /^33[05]0-/.test(number);
  }

  function numbersOf({ start, length, gaps, signs = ['', ' ', '.', '-', '/', '_', '\n', '\t'], before = '' }: Form): fc.Arbitrary<string> {
    return fc.tuple(digits(length - start.length), fc.tuple(...gaps.map(() => fc.constantFrom(...signs))))
      .map(([rest, chosen]) => {
        const signAfter = new Map(gaps.map((gap, index) => [gap, chosen.at(index)]));
        return before + (start + rest).replace(/\d/g, (digit, index: number) => digit + (signAfter.get(index + 1) ?? ''));
      })
      .filter((number) => !canStay(number));
  }

  it.each(FORMS)('is hidden as a whole: $name', async (form) => {
    const { text } = chat('Ana');
    await fc.assert(fc.property(numbersOf(form), (number) => {
      expect(text(`anota ${number} hoje`)).toBe('anota [removido] hoje');
    }));
  });

  it('is hidden as a whole: 10 to 19 digits in one piece', async () => {
    const { text } = chat('Ana');
    await fc.assert(fc.property(digits(10, 19).filter((number) => !number.startsWith('000201')), (number) => {
      expect(text(`anota ${number} hoje`)).toBe('anota [removido] hoje');
    }));
  });
});

describe('where a number in a listed form begins and ends', () => {
  it.each([
    ['has up to four characters between two groups', 'liga (11) - 3333 4444', 'liga [removido]'],
    ['does not have five characters between two groups', 'cpf 123     456 789 00 hoje', 'cpf 123     456 789 00 hoje'],
    ['has a dash with spaces around it, without an area code', 'liga 3333 - 4444 hoje', 'liga [removido] hoje'],
    ['has the + and the brackets', 'liga +55 (11) 98765-4321 hoje', 'liga [removido] hoje'],
    ['leaves the second part of an amount before it', 'supino 1.100 120 150 20', 'supino 1.100 [removido]'],
    ['does not keep a first group that looks like a day and a month', 'cartão 1212 3456 7890 1234 hoje', 'cartão [removido] hoje'],
    ['has up to 15 digits after a +', 'liga +1 202 555 0143 900', 'liga [removido]'],
    ['has at least 8 digits after a +', 'liga +290 22158 hoje', 'liga [removido] hoje'],
    ['does not have only 7 digits after a +', 'liga +290 2215 hoje', 'liga +290 2215 hoje'],
    ['is not a date', '22/12 98765-4321', '22/12 [removido]'],
    ['is not a time', '18:45 98765-4321', '18:45 [removido]'],
    ['is not an amount', '900,45 98765-4321', '900,45 [removido]'],
  ])('%s: %s', (_what, message, claude) => {
    expect(chat('Ana').text(message)).toBe(claude);
  });
});

describe('a "copia e cola" code', () => {
  /** A field has two digits for the kind, two digits for the length of the value, and the value. */
  function field(kind: string, value: string): string {
    return kind + String(value.length).padStart(2, '0') + value;
  }

  /** The code without its end, which is 6304 and four hexadecimal characters. */
  function startOfCode(phone: string, amount: string, name: string, city: string, bank = 'br.gov.bcb.pix'): string {
    return [
      '000201',
      field('26', field('00', bank) + field('01', phone)),
      field('52', '0000'),
      field('53', '986'),
      field('54', amount),
      field('58', 'BR'),
      field('59', name),
      field('60', city),
    ].join('');
  }

  const START = startOfCode('+5511987654321', '900.50', 'Fulano de Tal', 'SAO PAULO');
  const CODE = `${START}63041D3D`;

  // S35. The first 6304 is not always the end of the code: it can also stand in the phone number or in the name.
  it('is hidden as a whole, and the text after it stays', async () => {
    const phone = fc.oneof(digits(8), digits(4).map((rest) => `6304${rest}`)).map((rest) => `+55119${rest}`);
    const amount = fc.constantFrom('1.00', '98.65', '900.50', '1640.00');
    const name = fc.constantFrom('Fulano de Tal', 'ANA SOUZA', 'LOJA 6304ABCD', 'LOJA 6304');
    const city = fc.constantFrom('BRASILIA', 'SAO PAULO', 'RIO DE JANEIRO');
    const end = fc.nat({ max: 0xffff }).map((value) => value.toString(16).toUpperCase().padStart(4, '0'));
    const code = fc.tuple(phone, amount, name, city, end).map(([a, b, c, d, e]) => `${startOfCode(a, b, c, d)}6304${e}`);
    const { text } = chat('Ana');
    await fc.assert(fc.property(code, (found) => {
      expect(text(`paga aqui ${found} hoje não vou`)).toBe('paga aqui [removido] hoje não vou');
    }));
  });

  it('is hidden as a whole with a line break inside', () => {
    expect(chat('Ana').text(`paga ${CODE.slice(0, 60)}\n${CODE.slice(60)} hoje`)).toBe('paga [removido] hoje');
  });

  it('ends before the next paragraph', () => {
    expect(chat('Ana').text(`${CODE} esse\n\nou ${CODE}`)).toBe('[removido] esse\n\nou [removido]');
  });

  it('does not end at a line that has only a space', () => {
    expect(chat('Ana').text(`${CODE} esse\n \nou ${CODE}`)).toBe('[removido]');
  });

  it('stays if it is only the number 000201', () => {
    expect(chat('Ana').text('recibo 000201, hoje não vou')).toBe('recibo 000201, hoje não vou');
  });

  it.each([
    ['without its end', START],
    ['without its last character', CODE.slice(0, -1)],
    ['in capital letters', startOfCode('+5511987654321', '900.50', 'FULANO DE TAL', 'SAO PAULO', 'BR.GOV.BCB.PIX')],
  ])('is hidden up to the end of its line if it is damaged, %s', (_what, damaged) => {
    expect(chat('Ana').text(`paga ${damaged} hoje não vou\namanhã eu vou`)).toBe('paga [removido]\namanhã eu vou');
  });
});

/** Every message that does not give exactly this result, with what Claude gets. */
function otherResults(expected: readonly { message: string; claude: string }[]): string[] {
  const { text } = chat('Ana');
  return expected
    .map(({ message, claude }) => ({ message, claude, found: text(message) }))
    .filter(({ claude, found }) => found !== claude)
    .map(({ message, found }) => `${message} -> ${found}`);
}

/** One kind of private value with its spellings. The kinds stand only in this file. */
interface Kind { name: string; first: string; others: string[] }

/** A private value in a message, and what stands directly around it. */
interface Placed { before: string; value: string; after: string; isNumber: boolean; valueBefore?: string }

// G2, G3 and S35. The first build hid a value only if nothing unusual touched it, and no test had shown this.
describe('a value next to a neighbour', () => {
  const ADDRESSES: Kind[] = [
    { name: 'An email', first: 'maria@example.com', others: ['maria.souza+aula@mail.example.com', 'MARIA_77@example.com.br', 'maria@souza.fit.test', 'maria-souza@exemplo.test'] },
    { name: 'An email without its ending', first: 'maria.souza@gmail', others: ['insta@mariasilva', 'maria@hot_mail', 'mari4@gmail'] },
    {
      name: 'A link with http',
      first: 'https://exemplo.com/x',
      others: [
        'HTTPS://EXEMPLO.XYZ',
        'https://maps.google.com/?q=-23.550520,-46.633308',
        'https://www.google.com/maps/place/Rua+das+Flores,+77+-+Centro',
        'https://x.com/a(b)c',
        'https://x.com/p?q=a;b|c',
      ],
    },
    { name: 'A link with www', first: 'www.exemplo.com', others: ['www.fit-mariasilva.academy'] },
    { name: 'A link that ends with .br', first: 'loja.com.br', others: ['maria-silva.adv.br'] },
    { name: 'A link with a slash', first: 'instagram.com/exemplo', others: ['wa.me/mariasilva', 'exemplo.com:8080/x'] },
    { name: 'A username', first: '@maria.silva', others: ['@_maria', '@maria_silva77'] },
    { name: 'A random key', first: '123e4567-e89b-42d3-a456-4266554abcde', others: [] },
    { name: 'A CNPJ with letters', first: '45.ABC.345/01DE-35', others: ['45.abc.345/01de35', '12ABC34501DE35'] },
  ];
  const NUMBERS: Kind[] = [
    {
      name: 'A card with 16 digits',
      first: '4111 1111 1111 1111',
      others: ['4111-1111-1111-1111', '4111.1111.1111.1111', '4111  1111  1111  1111', '4111 - 1111 - 1111 - 1111', '4111\n1111\n1111\n1111', '41111111 11111111'],
    },
    { name: 'A card with 15 digits', first: '3711 123456 71234', others: ['3711-123456-71234'] },
    { name: 'A card with 14 digits', first: '3056 930902 5904', others: ['3056-930902-5904'] },
    { name: 'A CNPJ', first: '45.345.678/0001-00', others: ['45345678000100', '45 345 678 0001 00', '45.345.678 0001-00'] },
    {
      name: 'A CPF',
      first: '123.456.789-00',
      others: ['123 456 789 00', '12345678900', '123-456-789-00', '123456789-00', '123.456.789/00', '123_456_789_00', '123.456.789 - 00'],
    },
    {
      name: 'A mobile phone with 55',
      first: '+55 11 98765-4321',
      others: ['55 11 98765 4321', '+55(11)98765-4321', '+5511987654321', '+55 (11) 9 8765-4321', '55-11-98765-4321'],
    },
    { name: 'A phone with 55', first: '55 11 3333 4444', others: ['+55 11 3333-4444'] },
    { name: 'A mobile phone with a zero', first: '011 98765 4321', others: ['(011) 98765-4321', '0 11 98765-4321'] },
    { name: 'A phone with a zero', first: '011 3333 4444', others: [] },
    {
      name: 'A mobile phone',
      first: '11 98765 4321',
      others: ['(11) 98765-4321', '11987654321', '11.98765.4321', '11 9 8765 4321', '11-98765-4321', '11 98765_4321'],
    },
    { name: 'A phone', first: '11 3333 4444', others: ['(11) 3333-4444', '1133334444'] },
    { name: 'A mobile phone without area code', first: '98765-4321', others: ['98765 4321', '9 8765-4321', '987654321'] },
    { name: 'A phone without area code', first: '3333-4444', others: [] },
    {
      name: 'A number of another country',
      first: '+351 912 345 678',
      others: [
        '+351 91 234 56 78', '+351912345678', '+33 6 13 34 56 78', '+49 1512 3456 789', '+44 7911 123456',
        '+44 (20) 7911-1234', '+358 40 123 45 67', '+54 9 11 2345-6789', '+86 138 0013 8000',
      ],
    },
    { name: 'A card in one piece', first: '4111111111111111', others: [] },
    {
      name: 'Single digits',
      first: '5 4 3 5 4 3 5 4 3 5 4',
      others: ['5, 4, 3, 5, 4, 3, 5, 4, 3, 5, 4', '5.4.3.5.4.3.5.4.3.5.4', '5-4-3-5-4-3-5-4-3-5-4'],
    },
  ];
  const KINDS = [...ADDRESSES, ...NUMBERS];

  const NEIGHBOURS = ['pix', '18h', '18:30', '22/12', '22/12/2026', '1.640', '900,50', '22', '1640'];
  const SIGNS = Array.from('.,;:!?/-_=+#&*()|"~$%\'> ');
  /** These signs never belong to a number. */
  const SIGNS_OUTSIDE = Array.from(';!?=#&*|"~$%\'>');

  /** The rows of letters and digits with nothing else between them. No value has one in common with a neighbour. */
  function groupsOf(text: string): string[] {
    return text.match(/[\p{L}\p{Nd}]+/gu) ?? [];
  }

  /** Limit L1: the first group of a number stays if it can be the end of a date, a time or an amount before it. */
  function staysByL1(group: string, { before, value, isNumber }: Placed): boolean {
    return isNumber && value.startsWith(group) && /^\d{1,3}$/.test(group) && /\d[.,:/-]$/.test(before);
  }

  /** Every message in which a part of a value is left, with what Claude gets. */
  function leaksIn(all: readonly Placed[]): string[] {
    const { text } = chat('Ana');
    return all.flatMap((placed) => {
      const { before, value, after, valueBefore = '' } = placed;
      const message = `oi ${before}${value}${after} tchau`;
      const claude = text(message);
      const groups = groupsOf(`${valueBefore} ${value}`);
      const left = groupsOf(claude).filter((group) => groups.includes(group));
      // Without these two words the message was not cleaned at all, and then nothing would be left either.
      const isCleaned = claude.startsWith('oi ') && claude.endsWith(' tchau');
      const isHidden = left.length === 0 || (left.length === 1 && left.every((group) => staysByL1(group, placed)));
      return isCleaned && isHidden ? [] : [`${message} -> ${claude}`];
    });
  }

  /** The value with the neighbour after it, and with the neighbour before it. */
  function onBothSides(value: string, isNumber: boolean, signs: readonly string[], neighbours: readonly string[]): Placed[] {
    return signs.flatMap((sign) => neighbours.flatMap((neighbour) => [
      { before: '', value, after: sign + neighbour, isNumber },
      { before: neighbour + sign, value, after: '', isNumber },
    ]));
  }

  it('has all 25 kinds, 24 signs and 9 neighbours of the design', () => {
    expect([KINDS.length, new Set(SIGNS).size, NEIGHBOURS.length]).toEqual([25, 24, 9]);
  });

  describe('one neighbour: nothing of the first spelling is left', () => {
    it.each(KINDS)('$name', (kind) => {
      expect(leaksIn(onBothSides(kind.first, NUMBERS.includes(kind), SIGNS, NEIGHBOURS))).toEqual([]);
    });
  });

  // Fewer signs and neighbours keep mutation testing short.
  describe('other spellings: nothing of them is left', () => {
    it.each(KINDS.filter(({ others }) => others.length > 0))('$name', (kind) => {
      const signs = Array.from('.,:/-_ ');
      const neighbours = ['18h', '22/12', '1.640', '900,50', '22'];
      const all = kind.others.flatMap((value) => onBothSides(value, NUMBERS.includes(kind), signs, neighbours));
      expect(leaksIn(all)).toEqual([]);
    });
  });

  describe('two values: nothing of the two is left', () => {
    /** Limit L2: the email takes the beginning of the link, and the end of the link stays. */
    function isKnownGap(first: string, sign: string, second: string): boolean {
      return first === 'maria.souza@gmail' && second === 'instagram.com/exemplo' && ['.', '-'].includes(sign);
    }

    it.each(KINDS)('$name', ({ first }) => {
      const all = SIGNS.flatMap((sign) => KINDS
        .filter((second) => !isKnownGap(first, sign, second.first))
        .map((second) => ({ before: first + sign, value: second.first, after: '', isNumber: NUMBERS.includes(second), valueBefore: first })));
      expect(leaksIn(all)).toEqual([]);
    });
  });

  // G3: a neighbour that disappears can be the day of a class or an amount that somebody paid.
  describe('what stays: the sign and the neighbour', () => {
    it.each(NUMBERS)('$name', ({ first }) => {
      expect(otherResults(SIGNS_OUTSIDE.flatMap((sign) => NEIGHBOURS.flatMap((neighbour) => [
        { message: `oi ${first}${sign}${neighbour} tchau`, claude: `oi [removido]${sign}${neighbour} tchau` },
        { message: `oi ${neighbour}${sign}${first} tchau`, claude: `oi ${neighbour}${sign}[removido] tchau` },
      ])))).toEqual([]);
    });

    it('An email, with every sign after it', () => {
      expect(otherResults(SIGNS.flatMap((sign) => NEIGHBOURS.map((neighbour) => (
        { message: `oi maria@example.com${sign}${neighbour} tchau`, claude: `oi [removido]${sign}${neighbour} tchau` }
      ))))).toEqual([]);
    });
  });
});

// S41: "I am not coming today" must not become "I am coming today", because a link, an email or a username takes a word.
describe('a deciding word', () => {
  const WORDS = [
    ...wordsOf('Deciding words'),
    ...wordsOf('Beginnings of deciding words').flatMap((beginning) => [beginning, `${beginning}ei`]),
  ];

  function withoutAccents(word: string): string {
    return word.normalize('NFD').replace(/\p{M}/gu, '');
  }

  describe.each([
    ['as in the list', WORDS],
    ['in capital letters', WORDS.map((word) => word.toUpperCase())],
    ['without accents', WORDS.map(withoutAccents)],
  ])('%s', (_how, words) => {
    it.each([
      'instagram.com/exemplo', 'maria@exemplo.test', 'www.exemplo.com', '@maria.silva', 'https://exemplo', 'maria.souza@gmail',
    ])('stays after %s and a full stop', (value) => {
      expect(otherResults(words.map((word) => ({ message: `${value}.${word} oi`, claude: `[removido].${word} oi` })))).toEqual([]);
    });
  });

  it.each(['maria@example.com', 'maria.souza@gmail', 'instagram.com/exemplo'])('stays before a full stop and %s', (value) => {
    expect(otherResults(WORDS.map((word) => ({ message: `${word}.${value} oi`, claude: `${word}.[removido] oi` })))).toEqual([]);
  });

  it.each(['-', '_'])('stays after an email without its ending and %s', (sign) => {
    expect(otherResults(WORDS.map((word) => ({ message: `maria.souza@gmail${sign}${word} oi`, claude: `[removido]${sign}${word} oi` })))).toEqual([]);
  });

  it.each(['-', '/', '?', ':', '...', '!', '=', ',', ';', ')'])('stays after a link with a path and %s', (sign) => {
    expect(otherResults(WORDS.map((word) => ({ message: `instagram.com/exemplo${sign}${word} oi`, claude: `[removido]${sign}${word} oi` })))).toEqual([]);
  });
});

// S34: a date, a time or an amount that is hidden can make a class or a payment wrong.
describe('a date, a time or an amount', () => {
  // Every day from 2020 to 2039, so that the day always exists in its month.
  const day = fc.date({ min: new Date('2020-01-01T00:00:00Z'), max: new Date('2039-12-31T00:00:00Z'), noInvalidDate: true });
  const date = fc.tuple(day, fc.constantFrom('D/M', 'D/M/Y', 'D-M-Y', 'Y-M-D')).map(([value, form]) => {
    const [year = '', month = '', dayOfMonth = ''] = value.toISOString().slice(0, 10).split('-');
    return form.replace('D', dayOfMonth).replace('M', month).replace('Y', year);
  });
  const time = fc.tuple(twoDigits(5, 23), twoDigits(0, 59), fc.constantFrom('Hh', 'HhM', 'H:M'))
    .map(([hour, minute, form]) => form.replace('H', hour).replace('M', minute));
  // An amount with four digits always has its point here. Without it, it can be a part of a phone number.
  const amount = fc.tuple(
    fc.oneof(fc.integer({ min: 100, max: 999 }).map(String), fc.tuple(fc.integer({ min: 1, max: 99 }), digits(3)).map(([thousands, rest]) => `${String(thousands)}.${rest}`)),
    fc.oneof(fc.constant(''), digits(2).map((cents) => `,${cents}`)),
  ).map((parts) => parts.join(''));
  const twoDays = fc.tuple(twoDigits(1, 31), twoDigits(1, 31)).map((days) => days.join(' '));

  it('stays between two words', async () => {
    const { text } = chat('Ana');
    await fc.assert(fc.property(fc.oneof(date, time, amount, twoDays), (value) => {
      expect(text(`dia ${value} viajo`)).toBe(`dia ${value} viajo`);
    }), { numRuns: 300 });
  });

  it('stays after a date', async () => {
    const { text } = chat('Ana');
    // A comma or a full stop has a space after it. Without the space, 22/12.1640 is one long number.
    const separator = fc.constantFrom(' ', ', ', '. ', ' e ', ' - ');
    await fc.assert(fc.property(date, separator, fc.oneof(date, time, amount), (first, between, second) => {
      const message = `dia ${first}${between}${second} viajo`;
      expect(text(message)).toBe(message);
    }), { numRuns: 300 });
  });

  it.each([
    'dia 22-9-2026 1830',
    'dia 22/9/2026. 1830',
    'paguei 12/2026. 1640 no pix',
    'viajo 22/12/2026.',
    'viajo 2212-2912',
    'dias 0209 0509 0809 não vou',
    'paguei 22/12-1640',
    'paguei 1640-22/12',
    '22/12/2026-1640',
    '10.000-12.000',
  ])('stays in the message: %s', (message) => {
    expect(chat('Ana').text(message)).toBe(message);
  });

  it.each([
    ['days with a month', 'dias 6/1-8/1-13/1 não vou'],
    ['two dates', 'viajo 22/12/2026-29/12/2026'],
    ['a date with points', 'viajo 22.12.2026'],
    ['a date with the year first and points', 'viajo 2026.12.22'],
    ['a date in one piece with the year first', 'viajo 20261222'],
    ['two times', 'pode ser 1830-1930?'],
    ['the first and the last time of a day', 'pode ser 0500-2359?'],
    ['two round amounts', 'uns 2500-3050'],
    ['two amounts with a point', 'uns 1.640-1.480'],
    ['the first year', 'viajo 22/12/2020'],
    ['the last year', 'viajo 22/12/2039'],
  ])('stays although it has 8 digits or a dash, %s: %s', (_what, message) => {
    expect(chat('Ana').text(message)).toBe(message);
  });
});

describe('another long number', () => {
  it.each([
    ['two amounts that are not round', '1640-1480', '[NUMERO]'],
    ['weights with slashes', '100/120/140 kg', '[NUMERO] kg'],
    ['8 digits', 'protocolo 48213377.', 'protocolo [NUMERO].'],
    ['a year before 2020', 'anota 22/12/2019 hoje', 'anota [NUMERO] hoje'],
    ['a year after 2039', 'anota 22/12/2040 hoje', 'anota [NUMERO] hoje'],
    ['a day that does not exist', 'anota 32/12/2026 hoje', 'anota [NUMERO] hoje'],
    ['a month that does not exist', 'anota 22/13/2026 hoje', 'anota [NUMERO] hoje'],
    ['a time before 05:00', 'anota 0459-2359 hoje', 'anota [NUMERO] hoje'],
    ['a minute that does not exist', 'anota 0500-2360 hoje', 'anota [NUMERO] hoje'],
    ['a round amount and one that is not round', 'anota 1000-1575 hoje', 'anota [NUMERO] hoje'],
    ['a date without a space after the full stop', 'anota 22/12.1640 hoje', 'anota [NUMERO] hoje'],
  ])('is hidden as [NUMERO], %s: %s', (_what, message, claude) => {
    expect(chat('Ana').text(message)).toBe(claude);
  });

  it('is saved as [removido]', () => {
    expect(chat('Ana').save('protocolo 48213377.')).toBe('protocolo [removido].');
  });

  it('stays if it has only 7 digits', () => {
    expect(chat('Ana').text('protocolo 4821337')).toBe('protocolo 4821337');
  });
});

// The owner accepted these results with the design. If one of them changes, somebody has to decide it.
describe('the accepted mistakes and gaps for numbers and addresses', () => {
  it.each([
    ['a month and an amount with a dash', '12/2026-1640', '[removido]'],
    ['two amounts that look like a phone number', '2480-2640', '[removido]'],
    ['four amounts that look like a card', '1640 1480 1280 1000', '[removido]'],
    ['a day and two amounts', 'dia 9 1640 1480', 'dia [removido]'],
    ['ten repetitions', '5 5 5 5 5 5 5 5 5 5', '[removido]'],
  ])('hide too much: %s', (_what, message, claude) => {
    expect(chat('Ana').text(message)).toBe(claude);
  });

  it.each([
    ['looks like two round amounts', 'liga 2000-2100'],
    ['looks like two times', 'liga 2130-2245'],
    ['looks like two days', 'liga 2212-2912'],
    ['begins like a month', 'liga 11/2026 1234'],
    ['has a space in place of the dash', 'liga 3333 4444'],
    ['has a zero and three digits before it', 'liga 0800 123 4567'],
  ])('let a phone number through that %s: %s', (_what, message) => {
    expect(chat('Ana').text(message)).toBe(message);
  });
});

// S33: a text that is made to be slow must not stop the bot. This is the only test with a real clock.
describe('a text that is made to be slow', () => {
  it.each([
    'mal o ', '1 ', '1.', '1/2 ', 'Vi. ', 'dor no ', 'Ana ', '000201', '@a.', '(11) ', 'www.', '[saude', '6304AAAA', 'a-',
    'a@', 'a.b@', 'a.com/', '1 2,', '11 ', '4111 ', '1-', '.nao', '12.ABC.', '\u034f', 'a.com/x,', 'a.br/,', 'www.a/(', '22/12,',
    "a'", "D'", '1\t',
  ])('is cleaned in less than 2 seconds, with 10,000 characters: %j', (part) => {
    const { clean } = chat('Ana');
    const message = part.repeat(10_000).slice(0, 10_000);
    const start = performance.now();
    const result = clean(message);
    const milliseconds = performance.now() - start;
    // An error would be fast too.
    expect(result).toMatchObject({ cleaned: true });
    expect(milliseconds).toBeLessThan(2000);
  });
});
