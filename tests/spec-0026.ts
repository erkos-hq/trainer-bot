// Helper for the tests of design 0026. It reads the people, the chats and the messages from the feature file, and the
// word lists and the tables of results from the design. So the tests use what the owner approved, and not a copy of it.
// Whatever is not found is an error. Otherwise a test could pass with an empty list.
import { readFileSync } from 'node:fs';
import { createCleaning, type Cleaned, type Student, type Trainer } from '../src/cleaning/clean.ts';

export const BOT = 'treino_bot';
export const LEO: Trainer = { name: 'Léo Martins', nicknames: [] };

export interface TestChat {
  clean: (text: string) => Cleaned;
  /** The version for Claude, or the reason if the text was not cleaned. */
  text: (text: string) => string;
  /** The saved version, or the reason if the text was not cleaned. */
  save: (text: string) => string;
}

/** A message of the feature file, and what has to come out. `name` is the chat. */
export interface Row { name: string; message: string; claude: string; saved: string }

/** One row of a table: the text of each cell, by the title of its column. */
type Cells = ReadonlyMap<string, string>;

const FEATURE = linesOf(readFileSync(new URL('../features/0026-hide-private-data.feature', import.meta.url), 'utf8'));
const DESIGN = linesOf(readFileSync(new URL('../docs/designs/0026-hide-private-data.md', import.meta.url), 'utf8'));

function linesOf(text: string): string[] {
  return text.split('\n').map((line) => line.trim());
}

/** The lines from `start` up to the first one that `ends` accepts. */
function linesUntil(lines: readonly string[], start: number, ends: (line: string) => boolean): string[] {
  const rest = lines.slice(start);
  const end = rest.findIndex(ends);
  return end === -1 ? rest : rest.slice(0, end);
}

function lineAfter(lines: readonly string[], start: number, text: string): number {
  const found = lines.findIndex((line, index) => index >= start && line.includes(text));
  if (found === -1) throw new Error(`no line has the text: ${text}`);
  return found + 1;
}

function cellsOf(line: string): string[] {
  return line.split('|').slice(1, -1).map((cell) => cell.trim());
}

/** The table that starts at this line. Its first row has the titles of the columns. */
function tableAt(lines: readonly string[], start: number): Cells[] {
  const [titles, ...rows] = linesUntil(lines, start, (line) => !line.startsWith('|')).map(cellsOf);
  if (titles === undefined || rows.length === 0) throw new Error(`no table with rows comes after the line: ${lines.at(start - 1) ?? ''}`);
  return rows.map((cells) => {
    if (cells.length !== titles.length) throw new Error(`a row has another number of cells than its table: ${cells.join(' | ')}`);
    return new Map(titles.map((title, index) => [title, cells.at(index) ?? '']));
  });
}

function cell(row: Cells, title: string): string {
  const found = row.get(title);
  if (found === undefined) throw new Error(`the table has no column with the title: ${title}`);
  return found;
}

function splitAtCommas(text: string): string[] {
  return text.split(',').map((part) => part.trim()).filter((part) => part !== '');
}

/** A table of the Background, which comes before all scenarios. */
function backgroundTable(step: string): Cells[] {
  return tableAt(FEATURE, lineAfter(FEATURE, lineAfter(FEATURE, 0, 'Background:'), step));
}

const STUDENTS: readonly Student[] = backgroundTable('these students are registered:').map((row) => ({
  number: Number(cell(row, 'number')),
  name: cell(row, 'name'),
  nicknames: splitAtCommas(cell(row, 'nicknames')),
}));
const CHATS = backgroundTable('these chats exist:');

/** A chat of its own, with the trainer LEO and the bot BOT. `here` has the numbers of the students of this chat. */
export function chatWith(students: readonly Student[], here: readonly number[]): TestChat {
  const cleaning = createCleaning(LEO, students, BOT);
  const clean = (text: string): Cleaned => cleaning.clean(text, here);
  return {
    clean,
    text: (text) => {
      const result = clean(text);
      return result.cleaned ? result.text : result.reason;
    },
    save: (text) => {
      const result = clean(text);
      return result.cleaned ? cleaning.toSave(result.text) : result.reason;
    },
  };
}

/** A chat of the feature file. All students are registered, apart from those under "not registered". */
export function chat(name: string): TestChat {
  const found = CHATS.find((row) => cell(row, 'chat') === name);
  if (found === undefined) throw new Error(`the feature file has no chat with the name: ${name}`);
  const missing = splitAtCommas(cell(found, 'not registered')).map(Number);
  const here = splitAtCommas(cell(found, 'students')).map(Number);
  return chatWith(STUDENTS.filter(({ number }) => !missing.includes(number)), here);
}

/** In a table without the columns `claude` and `saved`, the message stays as it is. */
function rowOf(cells: Cells): Row {
  const name = cell(cells, 'chat');
  const message = cell(cells, 'message');
  if (!cells.has('claude') && !cells.has('saved')) return { name, message, claude: message, saved: message };
  return { name, message, claude: cell(cells, 'claude'), saved: cell(cells, 'saved') };
}

/** The example rows of every scenario outline whose title starts with this text. */
export function rowsOf(scenario: string): Row[] {
  const rows = FEATURE.flatMap((title, index) => {
    if (!title.startsWith(`Scenario Outline: ${scenario}`)) return [];
    const lines = linesUntil(FEATURE, index + 1, (line) => line.startsWith('Scenario'));
    return lines.flatMap((line, place) => (line === 'Examples:' ? tableAt(lines, place + 1).map(rowOf) : []));
  });
  if (rows.length === 0) throw new Error(`no scenario outline has a title that starts with: ${scenario}`);
  return rows;
}

/** What the chat gives for the message of a row. If everything is right, it is equal to the row. */
export function resultOf({ name, message }: Row): Row {
  const { text, save } = chat(name);
  return { name, message, claude: text(message), saved: save(message) };
}

/** One text in backticks. In the design, `\n` in it stands for a line break, and `\t` for a tab. */
function textInBackticks(written: string): string {
  const [, text] = /^`([^`]+)`$/.exec(written) ?? [];
  if (text === undefined) throw new Error(`this cell is not one text in backticks: ${written}`);
  return text.replaceAll(String.raw`\n`, '\n').replaceAll(String.raw`\t`, '\t');
}

/**
 * What has to come out for each text in the first table with the columns "Text" and "Result" after this title of the
 * design. The title is bold there and ends with a full stop. The result "stays" is the text itself.
 */
export function resultsAfter(title: string): { text: string; claude: string }[] {
  const bold = `**${title}.**`;
  const places = DESIGN.filter((line) => line.includes(bold)).length;
  if (places !== 1) throw new Error(`the design has to have this title in one line, and has it in ${String(places)}: ${title}`);
  const titlesOfColumns = lineAfter(DESIGN, lineAfter(DESIGN, 0, bold), '| Text | Result |') - 1;
  return tableAt(DESIGN, titlesOfColumns)
    .filter((row) => cell(row, 'Text') !== ':-')
    .map((row) => {
      const text = textInBackticks(cell(row, 'Text'));
      const result = cell(row, 'Result');
      return { text, claude: result === 'stays' ? text : textInBackticks(result) };
    });
}

/** The words and phrases of a list, by its exact name in the first column of the table under "Word lists". */
export function wordsOf(list: string): string[] {
  const heading = DESIGN.indexOf('### Word lists');
  if (heading === -1) throw new Error('the design has no heading "### Word lists"');
  const section = linesUntil(DESIGN, heading + 1, (line) => /^#+ /.test(line));
  const found = tableAt(section, section.findIndex((line) => line.startsWith('|'))).find((row) => cell(row, 'List') === list);
  if (found === undefined) throw new Error(`the design has no word list with the name: ${list}`);
  const words = splitAtCommas(cell(found, 'Words'));
  if (words.length === 0) throw new Error(`the word list is empty: ${list}`);
  return words;
}
