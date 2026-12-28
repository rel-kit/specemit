/**
 * Makes a generated Markdown page safe to compile as MDX. Text of a
 * specification may hold `{id}`, `<token>` or a line starting with `export`,
 * which MDX reads as code. They are escaped so they show as written; the
 * frontmatter, fenced code and code spans stay as they are. Pure and total.
 */

/**
 * The next piece of a line: an escaped character, backticks, a link's target or
 * a web address with what is attached to it, plain text up to any of these, or one other
 * character.
 */
const token =
  /^(?:\\[!-/:-@[-`{-~]|`+|\]\(\s*\S*|(?:https?:\/\/|www\.)(?:(?!\]\()\S)*|(?:(?!https?:\/\/|www\.|\]\()[^\\`{}<])+|[\s\S])/i

/** Start of a web address, which Markdown turns into a link on its own. */
const address = /^(?:https?:\/\/|www\.)/i

/** A separator of a generated table, which has spaces around it; code spans never cross it. */
const cellBorder = /(?<!\\)(\|)(?=\s|$)/

/**
 * Read a code span whose opening backticks were just passed.
 * @param opening - The opening backticks.
 * @param rest - Text after them.
 * @returns The span, or the backticks escaped when nothing closes them, and the text left.
 */
const readBackticks = (opening: string, rest: string): [string, string] => {
  const closing = new RegExp(`(?<!\`)\`{${opening.length}}(?!\`)`).exec(rest)
  if (!closing) return [opening.replace(/`/g, '\\`'), rest]
  const end = closing.index + opening.length
  return [opening + rest.slice(0, end), rest.slice(end)]
}

/**
 * Write the characters MDX or a code span would react to as character codes.
 * @param text - A link's target or a web address.
 * @returns The text, which Markdown shows as before.
 */
const toCodes = (text: string): string =>
  text.replace(/[{}<`]/g, (char) => `&#${char.charCodeAt(0)};`)

/**
 * Escape a web address. A backslash would become part of its link, so an
 * address such as `https://example.com/{id}` is shown as code. Where a code span
 * cannot stand, character codes are used.
 * @param text - The address with what is attached to it.
 * @param before - The line up to it; a backslash or a backtick rules out code.
 * @returns The address.
 */
const escapeAddress = (text: string, before: string): string => {
  if (!/[{}<`]/.test(text)) return text
  if (/[\\`]$/.test(before) || /[<`|]/.test(text)) return toCodes(text)
  const url = text.replace(/[)\].,;:!?'"]+$/, '')
  const code = url.replace(/\\([!-/:-@[-`{-~])/g, '$1')
  return `\`${code}\`${text.slice(url.length)}`
}

/**
 * Escape one run of text that holds no table separator.
 * @param text - Part of a line.
 * @returns The text; code spans that close within it are unchanged.
 */
const escapeText = (text: string): string => {
  let result = ''
  let rest = text
  while (rest) {
    const next = token.exec(rest)?.[0] ?? rest
    rest = rest.slice(next.length)
    let shown = /^[{}<]$/.test(next) ? `\\${next}` : next
    if (next.startsWith('`')) [shown, rest] = readBackticks(next, rest)
    else if (next.startsWith('](')) shown = toCodes(next)
    else if (address.test(next)) shown = escapeAddress(next, result)
    result += shown
  }
  return result
}

/**
 * Escape one line outside fenced code.
 * @param line - A Markdown line.
 * @returns The line; a leading space keeps `import` and `export` from starting a statement.
 */
const escapeLine = (line: string): string => {
  const text = line.startsWith('|')
    ? line.split(cellBorder).map(escapeText).join('')
    : escapeText(line)
  return /^(?:import|export)\b/.test(text) ? ` ${text}` : text
}

/**
 * Escape what MDX would read as code in a page.
 * @param page - Markdown page, with or without frontmatter.
 * @returns The page as MDX that shows the same text.
 */
export const escapeMdx = (page: string): string => {
  const frontmatter = /^---\n[\s\S]*?\n---\n/.exec(page)?.[0] ?? ''
  let fence = ''
  const lines = page
    .slice(frontmatter.length)
    .split('\n')
    .map((line) => {
      const run = /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})/.exec(line)?.[1] ?? ''
      if (!fence) {
        fence = run
        return run ? line : escapeLine(line)
      }
      if (run.startsWith(fence) && line.trim() === run) fence = ''
      return line
    })
  return frontmatter + lines.join('\n')
}
