/**
 * Small text helpers for generated Markdown: the frontmatter fields a page
 * shows, plain text of inline markup, backslash escapes, and heading ids. Pure
 * and total.
 */
import type { PageSource } from './text.types'
export type * from './text.types'

/**
 * Remove inline markup and escapes, keeping link and code text.
 * @param value - Inline Markdown.
 * @returns Plain text.
 */
export const stripMarkdown = (value: string): string =>
  value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(?<!\\)\*([^*]+)\*/g, '$1')
    .split(/(`[^`]+`)/)
    .map((part) =>
      /^`[^`]+`$/.test(part) ? part.slice(1, -1) : unescapeMarkdown(part),
    )
    .join('')
    .trim()

/**
 * Resolve the escapes the generator writes: a backslash before punctuation,
 * such as `\{`, and the codes of `{`, `}`, `<` and a backtick, such as `&#123;`.
 * @param value - Text outside code spans.
 * @returns The text as it should show.
 */
export const unescapeMarkdown = (value: string): string =>
  value.replace(
    /\\([!-/:-@[-`{-~])|&#(123|125|60|96);/g,
    (_match, escaped?: string, code?: string) =>
      escaped ?? String.fromCharCode(Number(code)),
  )

/**
 * Plain text with collapsed spaces, for comparing two Markdown strings.
 * @param value - Inline Markdown.
 * @returns Comparable text.
 */
export const comparableText = (value: string): string =>
  stripMarkdown(value).replace(/\s+/g, ' ').trim()

/**
 * A heading id that is unique on its page.
 * @param value - Heading text.
 * @param used - Ids given so far with their counts; updated.
 * @returns A slug, with `-2`, `-3`… for repeats.
 */
export const headingId = (value: string, used: Map<string, number>): string => {
  const base =
    stripMarkdown(value)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'section'
  const seen = used.get(base) ?? 0
  used.set(base, seen + 1)
  return seen === 0 ? base : `${base}-${seen + 1}`
}

/**
 * One scalar frontmatter field.
 * @param lines - Frontmatter lines.
 * @param key - Field name.
 * @returns The value without quotes, or `undefined`.
 */
const field = (
  lines: ReadonlyArray<string>,
  key: string,
): string | undefined => {
  const value = lines
    .find((line) => line.startsWith(`${key}:`))
    ?.slice(key.length + 1)
    .trim()
  if (!value) return undefined
  if (!value.startsWith('"')) return value.replace(/^'|'$/g, '')
  try {
    return String(JSON.parse(value))
  } catch {
    return value.replace(/^"|"$/g, '')
  }
}

/**
 * Split a page into its frontmatter fields and body.
 * @param source - The MDX file.
 * @returns The body and the title and description, if set.
 */
export const parsePageSource = (source: string): PageSource => {
  const text = source.replace(/\r\n/g, '\n')
  const end = text.startsWith('---\n') ? text.indexOf('\n---', 4) : -1
  if (end === -1)
    return { body: text, title: undefined, description: undefined }
  const lines = text.slice(4, end).split('\n')
  return {
    body: text.slice(end + 4).replace(/^\n+/, ''),
    title: field(lines, 'title'),
    description: field(lines, 'description'),
  }
}
