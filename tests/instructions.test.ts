import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INSTRUCTIONS, INSTRUCTIONS_VERSION } from '../src/reader/instructions.ts';

// The texts in backticks of the table "Examples to test first" in the brief. Card #25 measures the model with chats
// from this table, so the model must not see them in the instructions. Short words such as "pode" are not collected.
function forbiddenTexts(): string[] {
  const lines = readFileSync(new URL('../docs/brief.md', import.meta.url), 'utf8').split('\n');
  const heading = lines.findIndex((line) => line.trimEnd() === '## Examples to test first');
  if (heading === -1) return [];
  const rest = lines.slice(heading + 1);
  const next = rest.findIndex((line) => line.startsWith('## '));
  return rest
    .slice(0, next === -1 ? rest.length : next)
    .filter((line) => line.startsWith('|'))
    .flatMap((line) => [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? ''))
    .filter((text) => text.length > 12);
}

// A word that is also the start of a longer word of the list. The longer one is taken out first, so that it cannot
// hide that the shorter one is missing.
const HIDDEN_BY = new Map([
  ['cancelled', 'cancelledBy'],
  ['YYYY-MM', 'YYYY-MM-DDTHH:MM'],
]);

describe('the instructions for the model', () => {
  it.each([
    'given',
    'missed',
    'cancelled',
    'moved',
    'payment',
    'nothing',
    'not_clear',
    'person',
    'classAt',
    'cancelledBy',
    'proof',
    'YYYY-MM-DDTHH:MM',
    'YYYY-MM',
    '[SAUDE]',
    '[NUMERO]',
    '[removido]',
  ])('contain %s', (word) => {
    const longer = HIDDEN_BY.get(word);
    const text = longer === undefined ? INSTRUCTIONS : INSTRUCTIONS.replaceAll(longer, ' ');
    expect(text).toContain(word);
  });

  it('are compared with at least 15 texts of the brief, so the table is read correctly', () => {
    expect(forbiddenTexts().length).toBeGreaterThanOrEqual(15);
  });

  it('contain no example from the brief, whatever the capital letters', () => {
    const instructions = INSTRUCTIONS.toLowerCase();
    const found = forbiddenTexts().filter((text) => instructions.includes(text.toLowerCase()));
    expect(found).toEqual([]);
  });

  it('are version 1', () => {
    expect({ INSTRUCTIONS_VERSION }).toEqual({ INSTRUCTIONS_VERSION: 1 });
  });
});
