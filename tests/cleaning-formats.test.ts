// Numbers, links, emails and codes, the ordinary messages that must not change, the known mistakes and gaps, and speed.
// All data is invented: emails end with example.com, and the CPF numbers in the examples have wrong check digits.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { chat, resultOf, rowsOf } from './spec-0026.ts';

describe.each(['A fixed format', 'An ordinary message', 'Known mistake', 'Known gap'])('the messages of the feature file: %s', (scenario) => {
  it.each(rowsOf(scenario))('$name: $message', (row) => {
    expect(resultOf(row)).toEqual(row);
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

  it.each('com net org br me app io co ly gl be tv link site online page info dev store shop club fit pro bio ee to gg us pt'.split(' '))('is hidden if it has a slash and the ending .%s', (ending) => {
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
    { name: 'a CNPJ', start: '', length: 14, gaps: [2, 5, 8, 12] },
    { name: 'a mobile phone with 55', start: '55119', length: 13, gaps: [2, 4, 5, 9] },
    { name: 'a phone with 55', start: '55113', length: 12, gaps: [2, 4, 8] },
    { name: 'a mobile phone with a zero', start: '0119', length: 12, gaps: [1, 3, 4, 8] },
    { name: 'a phone with a zero', start: '0113', length: 11, gaps: [1, 3, 7] },
    { name: 'a CPF', start: '', length: 11, gaps: [3, 6, 9] },
    { name: 'a mobile phone', start: '119', length: 11, gaps: [2, 3, 7] },
    { name: 'a phone', start: '113', length: 10, gaps: [2, 6] },
    { name: 'a mobile phone without area code', start: '9', length: 9, gaps: [1, 5] },
    { name: 'a phone without area code', start: '33', length: 8, gaps: [4], signs: ['-'] },
    { name: 'a number of another country', start: '351', length: 12, gaps: [3, 6, 9], signs: ['', ' ', '.', '-'], before: '+' },
  ];

  /** The cleaning keeps some numbers on purpose, or a part of them. They are left out here. */
  function canStay(number: string): boolean {
    const groups = number.match(/\d+/g) ?? [];
    // A year, as in 11-9.2020 0000, and a date in one piece, as in 9 22122026.
    const hasYear = groups.some((group) => /^20[23]\d$/.test(group) || /^20[23]\d{5}$/.test(group) || /^\d{4}20[23]\d$/.test(group));
    // Two round amounts, as in 3300-4500. It is enough to look at the first one.
    return hasYear || /^33[05]0-/.test(number);
  }

  function numbersOf({ start, length, gaps, signs = ['', ' ', '.', '-', '/'], before = '' }: Form): fc.Arbitrary<string> {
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
    ['has up to three characters between two groups', 'cpf 123 - 456 - 789 - 00 hoje', 'cpf [removido] hoje'],
    ['does not have four characters between two groups', 'cpf 123    456 789 00 hoje', 'cpf 123    456 789 00 hoje'],
    ['has the + and the brackets', 'liga +55 (11) 98765-4321 hoje', 'liga [removido] hoje'],
    ['does not begin in the middle of an amount', 'supino 1.100 120 150 20', 'supino 1.100 120 150 20'],
    ['ends with the group that reaches 10 digits after a +', 'liga +1 202 555 0143 900', 'liga [removido] 900'],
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
  it.each(['mal o ', '1 ', '1.', '1/2 ', 'Vi. ', 'dor no ', 'Ana ', '000201', '@a.', '(11) ', 'www.', '[saude', '6304AAAA', 'a-'])('is cleaned in less than 1 second, with 10,000 characters: %j', (part) => {
    const { clean } = chat('Ana');
    const message = part.repeat(10_000).slice(0, 10_000);
    const start = performance.now();
    const result = clean(message);
    const milliseconds = performance.now() - start;
    // An error would be fast too.
    expect(result).toMatchObject({ cleaned: true });
    expect(milliseconds).toBeLessThan(1000);
  });
});
