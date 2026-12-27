/**
 * MDX-safe text helpers for the Blume documentation materializer. Text taken
 * from a specification (titles, descriptions, table cells) is written into MDX,
 * where `{`, `}` and `<` start expressions and JSX; `escapeMdx` escapes them
 * outside code spans and fenced blocks, which MDX keeps verbatim. `fence`
 * picks a backtick fence longer than any run inside the code, `frontmatter`
 * writes YAML with JSON-quoted values, and `jsxString` writes an attribute
 * value as a JSX string expression. Every helper is pure and deterministic.
 */

/**
 * Escape the MDX-significant characters of one line of prose.
 * @param text - Text outside code spans.
 * @returns The text with `{ }` backslash-escaped and `<` as `&lt;`.
 */
const escapeProse = (text: string): string =>
  text.replace(/[{}]/g, (brace) => `\\${brace}`).replace(/</g, '&lt;')

/**
 * Escape one line, leaving inline code spans untouched.
 * @param line - One Markdown line outside a fenced block.
 * @returns The escaped line.
 */
const escapeLine = (line: string): string =>
  line
    .split(/(`+[^`]*`+)/g)
    .map((part, index) => (index % 2 === 1 ? part : escapeProse(part)))
    .join('')

/**
 * Escape Markdown text for MDX, keeping fenced code blocks and code spans verbatim.
 * @param markdown - Markdown taken from the specification or the documentation model.
 * @returns MDX that renders the same text without being parsed as JSX or expressions.
 */
export const escapeMdx = (markdown: string): string => {
  let fenceMarker: string | undefined
  return markdown
    .split('\n')
    .map((line) => {
      const opener = /^\s*(`{3,}|~{3,})/.exec(line)?.[1]
      if (fenceMarker !== undefined) {
        if (opener?.startsWith(fenceMarker)) fenceMarker = undefined
        return line
      }
      if (opener) {
        fenceMarker = opener
        return line
      }
      return escapeLine(line)
    })
    .join('\n')
}

/**
 * Escape a table cell: MDX rules plus the pipe that would end the cell.
 * @param cell - Cell text.
 * @returns Text safe inside a GFM table row on one line.
 */
export const escapeCell = (cell: string): string =>
  escapeMdx(cell.replace(/\r?\n/g, ' ')).replace(/\|/g, '\\|')

/**
 * Render a fenced code block whose fence cannot be closed by the code itself.
 * @param language - Fence language, such as `json` or `ts`.
 * @param title - Optional block title shown by Blume (text after the language).
 * @param code - Code; a trailing newline is removed.
 * @returns The block as lines.
 */
export const fence = (
  language: string,
  title: string | undefined,
  code: string,
): string[] => {
  const longest = Math.max(
    2,
    ...[...code.matchAll(/`+/g)].map((match) => match[0].length),
  )
  const marker = '`'.repeat(longest + 1)
  const info = title === undefined ? language : `${language} ${title}`
  return [`${marker}${info}`, code.replace(/\n$/, ''), marker]
}

/**
 * Write YAML frontmatter with every value JSON-quoted (valid YAML scalars).
 * @param fields - Ordered field names and values; `undefined` values are skipped.
 * @returns The frontmatter block as lines, followed by a blank line.
 */
export const frontmatter = (
  fields: ReadonlyArray<readonly [string, string | undefined]>,
): string[] => [
  '---',
  ...fields.flatMap(([key, value]) =>
    value === undefined ? [] : [`${key}: ${JSON.stringify(value)}`],
  ),
  '---',
  '',
]

/**
 * Write a JSX attribute value as a string expression, so quotes and braces are safe.
 * @param value - Attribute text.
 * @returns `{"..."}`.
 */
export const jsxString = (value: string): string => `{${JSON.stringify(value)}}`

/**
 * Join lines into one file body with single blank lines and a trailing newline.
 * @param lines - Rendered lines.
 * @returns The file content.
 */
export const joinLines = (lines: ReadonlyArray<string>): string => {
  const content = lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return `${content}\n`
}
