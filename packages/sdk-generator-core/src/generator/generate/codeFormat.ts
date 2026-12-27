/**
 * Primitive array property used by SDK generation.
 */
const primitiveArrayProperty = /^(\s*)([A-Za-z_$][A-Za-z0-9_$]*|'[^']+'): \[$/

/**
 * Collapse primitive arrays for SDK generation.
 * @param source - Source data or source identity consumed by this operation.
 * @returns The `string` result.
 */
const collapsePrimitiveArrays = (source: string): string => {
  const lines = source.split('\n')
  const formatted: string[] = []

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? ''
    const match = line.match(primitiveArrayProperty)
    if (!match) {
      formatted.push(line)
      continue
    }

    const [raw, indent, property] = match
    const items: string[] = []
    let cursor = index + 1
    while (cursor < lines.length) {
      const current = lines[cursor]?.trim() ?? ''
      if (current === '],') {
        break
      }
      if (!current || /[\[\]{}]/.test(current) || !current.endsWith(',')) {
        items.length = 0
        break
      }
      items.push(current.slice(0, -1))
      cursor += 1
    }

    const collapsed = `${indent}${property}: [${items.join(', ')}],`
    if (items.length && cursor < lines.length && collapsed.length <= 80) {
      formatted.push(collapsed)
      index = cursor
      continue
    }

    formatted.push(raw)
  }

  return formatted.join('\n')
}

/**
 * Format type script snippet for SDK generation.
 * @param source - Source data or source identity consumed by this operation.
 * @returns The `string` result.
 */
export const formatTypeScriptSnippet = (source: string): string => {
  const trimmed = source.trim()
  return collapsePrimitiveArrays(trimmed)
}
