import { formatTypeScriptSnippet } from './codeFormat'
import { placeholderHint } from './examplePlaceholder'

/**
 * Render a value the generator could not sample as a comment line.
 * @param hint - What the reader has to supply, from `examplePlaceholder.ts`.
 * @param label - Property name the value belongs to, or an empty string for an array item.
 * @returns A `// key: <hint>` line, so the example shows no literal the SDK would reject.
 */
const placeholderLine = (hint: string, label: string): string =>
  `// ${label ? `${label}: ` : ''}<${hint}>`

/**
 * Test object under the SDK generation contract.
 * @param value - Value examined or transformed by the declared operation.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Test identifier under the SDK generation contract.
 * @param value - Value examined or transformed by the declared operation.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isIdentifier = (value: string): boolean =>
  /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(value)

/**
 * Escape string literal for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const escapeStringLiteral = (value: string): string =>
  value.replace(/[\u0000-\u001f\u007f\u2028\u2029\\']/g, (character) => {
    switch (character) {
      case '\\':
        return '\\\\'
      case "'":
        return "\\'"
      case '\b':
        return '\\b'
      case '\f':
        return '\\f'
      case '\n':
        return '\\n'
      case '\r':
        return '\\r'
      case '\t':
        return '\\t'
      case '\v':
        return '\\v'
      case '\u2028':
        return '\\u2028'
      case '\u2029':
        return '\\u2029'
      default:
        return `\\x${character.charCodeAt(0).toString(16).padStart(2, '0')}`
    }
  })

/**
 * Object property for SDK generation.
 * @param key - Identity used for lookup, matching or stable indexing.
 * @returns The `string` result.
 */
const objectProperty = (key: string): string =>
  isIdentifier(key) ? key : `'${escapeStringLiteral(key)}'`

/**
 * To type script literal for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @param indent - Indentation applied to emitted text.
 * @returns The `string` result.
 */
export const toTypeScriptLiteral = (value: unknown, indent = 0): string => {
  const spacing = ' '.repeat(indent)
  const childSpacing = ' '.repeat(indent + 2)

  if (Array.isArray(value)) {
    if (!value.length) {
      return '[]'
    }

    return [
      '[',
      ...value.map((item) => {
        const hint = placeholderHint(item)
        return hint === undefined
          ? `${childSpacing}${toTypeScriptLiteral(item, indent + 2)},`
          : `${childSpacing}${placeholderLine(hint, '')}`
      }),
      `${spacing}]`,
    ].join('\n')
  }

  if (isObject(value)) {
    const entries = Object.entries(value)
    if (!entries.length) {
      return '{}'
    }

    return [
      '{',
      ...entries.map(([key, entryValue]) => {
        const hint = placeholderHint(entryValue)
        return hint === undefined
          ? `${childSpacing}${objectProperty(key)}: ${toTypeScriptLiteral(entryValue, indent + 2)},`
          : `${childSpacing}${placeholderLine(hint, objectProperty(key))}`
      }),
      `${spacing}}`,
    ].join('\n')
  }

  if (typeof value === 'string') {
    return `'${escapeStringLiteral(value)}'`
  }

  return JSON.stringify(value) ?? 'undefined'
}

/**
 * Compact type script literal for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string | undefined` result.
 */
export const compactTypeScriptLiteral = (
  value: unknown,
): string | undefined => {
  // A placeholder is printed as a comment line, which a one-line literal cannot hold.
  const children = isObject(value) ? Object.values(value) : value
  if (
    Array.isArray(children) &&
    children.some((child) => placeholderHint(child) !== undefined)
  )
    return undefined

  if (Array.isArray(value)) {
    if (value.every((item) => !isObject(item) && !Array.isArray(item))) {
      return `[${value.map((item) => toTypeScriptLiteral(item)).join(', ')}]`
    }
    return undefined
  }

  if (!isObject(value)) {
    return toTypeScriptLiteral(value)
  }

  const entries = Object.entries(value)
  if (
    entries.length > 0 &&
    entries.every(
      ([, entryValue]) => !isObject(entryValue) && !Array.isArray(entryValue),
    )
  ) {
    return `{ ${entries
      .map(
        ([key, entryValue]) =>
          `${objectProperty(key)}: ${toTypeScriptLiteral(entryValue)}`,
      )
      .join(', ')} }`
  }

  return undefined
}

/**
 * Build sdk usage call while retaining the SDK generation conventions.
 * @param methodPath - Combined HTTP method/path identity used to match operations.
 * @param args - Arguments forwarded in their declared order.
 * @returns The `string[]` result.
 */
export const renderSdkUsageCall = (
  methodPath: string,
  args: readonly unknown[],
): string[] => {
  if (!args.length) {
    return formatTypeScriptSnippet(
      `const result = await ${methodPath}();`,
    ).split('\n')
  }

  const compactArgs = args.map(compactTypeScriptLiteral)
  if (compactArgs.every((arg): arg is string => arg !== undefined)) {
    const compactCall = `const result = await ${methodPath}(${compactArgs.join(', ')});`
    if (compactCall.length <= 80) {
      return formatTypeScriptSnippet(compactCall).split('\n')
    }
  }

  if (args.length === 1) {
    return formatTypeScriptSnippet(
      `const result = await ${methodPath}(${toTypeScriptLiteral(args[0], 0)});`,
    ).split('\n')
  }

  if (
    args.length >= 2 &&
    compactArgs.slice(0, -1).every((arg): arg is string => arg !== undefined) &&
    isObject(args[args.length - 1])
  ) {
    const prefixArgs = compactArgs.slice(0, -1).join(', ')
    return formatTypeScriptSnippet(
      `const result = await ${methodPath}(${prefixArgs}, ${toTypeScriptLiteral(args[args.length - 1], 0)});`,
    ).split('\n')
  }

  const lines = [`const result = await ${methodPath}(`]
  args.forEach((arg) => {
    /**
     * Literal for SDK generation.
     */
    const literal = (
      compactTypeScriptLiteral(arg) ?? toTypeScriptLiteral(arg, 0)
    )
      .split('\n')
      .map((line) => `  ${line}`)
    literal.forEach((line, index) => {
      const suffix = index === literal.length - 1 ? ',' : ''
      lines.push(`${line}${suffix}`)
    })
  })
  lines.push(');')
  return formatTypeScriptSnippet(lines.join('\n')).split('\n')
}
