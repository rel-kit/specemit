/**
 * What single Markdown lines are: the patterns that start each kind of block,
 * and helpers that measure and split lines. `blocks.ts` reads blocks with them.
 * Pure and total.
 */

/** Marker of a bulleted item. */
export const bullet = /^\s*[-*]\s+/
/** Marker of a numbered item. */
export const numbered = /^\s*\d+\.\s+/
/** Marker of any list item. */
export const marker = /^\s*(?:[-*]|\d+\.)\s+/
/** Start of a quoted line. */
export const quote = /^\s*>\s?/
/** A heading: its hashes and its text. */
export const heading = /^(#{1,6})\s+(.+)$/
/** One line of an MDX `import` or `export` statement. */
export const statement =
  /^(?:import\s+(?:['"{*]|.*\sfrom\s+['"])|export\s+(?:[{*]|default\s|(?:const|let|var|function|class)\s+[\w$]+\s*[=({:]))/
/** The line below a table's header. */
const separator = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$/

/**
 * The cells of a table row; `\|` stays inside its cell.
 * @param line - A table line.
 * @returns Trimmed cells.
 */
export const cells = (line: string): string[] =>
  line
    .trim()
    .replace(/^\|/, '')
    .replace(/(?<!\\)\|$/, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replaceAll('\\|', '|'))

/**
 * Whether a table starts at a line.
 * @param lines - Page lines.
 * @param at - Line to test.
 * @returns `true` for a header line followed by a separator.
 */
export const startsTable = (
  lines: ReadonlyArray<string>,
  at: number,
): boolean =>
  (lines[at] ?? '').includes('|') && separator.test(lines[at + 1] ?? '')

/**
 * Index of the first line from `from` that fails a test.
 * @param lines - Page lines.
 * @param from - First line to test.
 * @param accept - Whether a line still belongs to the block.
 * @returns The index after the run.
 */
export const runEnd = (
  lines: ReadonlyArray<string>,
  from: number,
  accept: (line: string, index: number) => boolean,
): number => {
  let index = from
  while (index < lines.length && accept(lines[index] ?? '', index)) index += 1
  return index
}

/**
 * Number of spaces a line starts with.
 * @param line - A page line.
 * @returns The count; the whole length for a blank line.
 */
export const indent = (line: string): number => line.search(/\S|$/)
