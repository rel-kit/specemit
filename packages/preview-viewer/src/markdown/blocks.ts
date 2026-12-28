/**
 * Splits a generated page into blocks: headings, paragraphs, lists, tables,
 * quotes, code and Mermaid diagrams. It covers the Markdown the generator
 * writes and what people add by hand; `import` and `export` statements of MDX
 * are skipped, sentences that start with those words are not. Pure and total.
 */
import type {
  BlockRead,
  ListItem,
  MarkdownBlock,
  PageHeading,
  ParsedMarkdown,
} from './blocks.types'
import {
  bullet,
  cells,
  heading,
  indent,
  marker,
  numbered,
  quote,
  runEnd,
  startsTable,
  statement,
} from './block-lines'
import { parseFenceInfo } from './code-fence'
import { headingId, stripMarkdown } from './text'
export type * from './blocks.types'

/**
 * Read a fenced block; an unclosed fence runs to the end of the page.
 * @param lines - Page lines.
 * @param at - Index of the opening fence.
 * @returns A code or Mermaid block and the index after it.
 */
const readFence = (lines: ReadonlyArray<string>, at: number): BlockRead => {
  const { language, title } = parseFenceInfo((lines[at] ?? '').slice(3))
  const end = runEnd(lines, at + 1, (line) => !/^```\s*$/.test(line))
  const code = lines.slice(at + 1, end).join('\n')
  return {
    block:
      language === 'mermaid'
        ? { kind: 'mermaid', source: code, title }
        : { kind: 'code', code, language, title },
    next: end + 1,
  }
}

/**
 * Read a quote; its lines form one paragraph.
 * @param lines - Page lines.
 * @param at - Index of the first quoted line.
 * @returns The quote and the index after it.
 */
const readQuote = (lines: ReadonlyArray<string>, at: number): BlockRead => {
  const next = runEnd(lines, at, (line) => quote.test(line))
  const text = lines.slice(at, next).map((line) => line.replace(quote, ''))
  return { block: { kind: 'banner', content: text.join(' ').trim() }, next }
}

/**
 * Nest list lines by their indentation.
 * @param lines - Lines that each start with a list marker.
 * @returns Items; a line indented more than the first belongs to the item above it.
 */
const nestItems = (lines: ReadonlyArray<string>): ListItem[] => {
  const level = indent(lines[0] ?? '')
  return lines.flatMap((line, index) => {
    if (index > 0 && indent(line) > level) return []
    const end = runEnd(lines, index + 1, (below) => indent(below) > level)
    return [
      {
        content: line.replace(marker, '').trim(),
        ordered: numbered.test(line),
        children: nestItems(lines.slice(index + 1, end)),
      },
    ]
  })
}

/**
 * Read a list; its first marker decides whether it is numbered.
 * @param lines - Page lines.
 * @param at - Index of the first item.
 * @returns The list and the index after it.
 */
const readList = (lines: ReadonlyArray<string>, at: number): BlockRead => {
  const ordered = numbered.test(lines[at] ?? '')
  const own = ordered ? numbered : bullet
  const next = runEnd(
    lines,
    at,
    (line) => own.test(line) || (marker.test(line) && indent(line) > 0),
  )
  const items = nestItems(lines.slice(at, next))
  return { block: { kind: 'list', items }, next }
}

/**
 * Read a table: header, separator and rows.
 * @param lines - Page lines.
 * @param at - Index of the header line.
 * @returns The table and the index after it.
 */
const readTable = (lines: ReadonlyArray<string>, at: number): BlockRead => {
  const next = runEnd(lines, at + 2, (line) => line.includes('|'))
  return {
    block: {
      kind: 'table',
      headers: cells(lines[at] ?? ''),
      rows: lines.slice(at + 2, next).map(cells),
    },
    next,
  }
}

/**
 * Read a paragraph: every line until a blank one or another block.
 * @param lines - Page lines.
 * @param at - Index of the first line.
 * @returns The paragraph and the index after it.
 */
const readParagraph = (lines: ReadonlyArray<string>, at: number): BlockRead => {
  const next = runEnd(
    lines,
    at + 1,
    (line, index) =>
      line.trim() !== '' &&
      !line.startsWith('```') &&
      ![heading, marker, quote].some((mark) => mark.test(line)) &&
      !startsTable(lines, index),
  )
  const content = lines.slice(at, next).join(' ').trim()
  return { block: { kind: 'paragraph', content }, next }
}

/**
 * Read the block that starts at a line that is neither blank nor a heading.
 * @param lines - Page lines.
 * @param at - Index of the block's first line.
 * @returns The block and the index after it.
 */
const readBlock = (lines: ReadonlyArray<string>, at: number): BlockRead => {
  const line = lines[at] ?? ''
  if (line.startsWith('```')) return readFence(lines, at)
  if (quote.test(line)) return readQuote(lines, at)
  if (marker.test(line)) return readList(lines, at)
  if (startsTable(lines, at)) return readTable(lines, at)
  return readParagraph(lines, at)
}

/**
 * Parse a page body.
 * @param body - Markdown without frontmatter.
 * @returns Blocks in reading order, the headings below level one, and the title.
 */
export const parseMarkdown = (body: string): ParsedMarkdown => {
  const lines = body.replace(/\r\n/g, '\n').split('\n')
  const blocks: MarkdownBlock[] = []
  const headings: PageHeading[] = []
  const used = new Map<string, number>()
  let title: string | undefined
  let index = 0
  while (index < lines.length) {
    const line = lines[index] ?? ''
    const match = heading.exec(line)
    if (match) {
      const level = match[1]?.length ?? 1
      const content = (match[2] ?? '').trim()
      const id = headingId(content, used)
      const text = stripMarkdown(content)
      if (level === 1) title ??= text
      else if (level <= 4) headings.push({ depth: level, id, text })
      blocks.push({ kind: 'heading', content, id, level })
      index += 1
    } else if (line.trim() === '' || statement.test(line)) {
      index += 1
    } else {
      const { block, next } = readBlock(lines, index)
      blocks.push(block)
      index = next
    }
  }
  return { blocks, headings, title }
}
