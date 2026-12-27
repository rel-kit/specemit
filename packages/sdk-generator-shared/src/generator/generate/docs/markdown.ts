/**
 * Slugify docs segment for sdk documentation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
export const slugifyDocsSegment = (value: string): string => {
  const slug = value
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return slug || 'operation'
}

/**
 * Markdown escape for sdk documentation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
export const markdownEscape = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ')

/**
 * Markdown inline code for sdk documentation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
export const markdownInlineCode = (value: string): string =>
  `\`${value.replace(/`/g, '\\`')}\``

/**
 * Normalize markdown text according to the sdk documentation contract.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
export const normalizeMarkdownText = (
  value: string | null | undefined,
): string => (value ?? '').trim().replace(/\s+/g, ' ')

/**
 * Format markdown example for sdk documentation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
export const formatMarkdownExample = (value: unknown): string => {
  if (value === undefined) {
    return ''
  }

  return ['```json', JSON.stringify(value, null, 2), '```'].join('\n')
}
