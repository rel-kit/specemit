import { EOL } from 'os'

import { reservedWordsRegExp } from '@specemit/sdk-generator-shared/utils/core/reservedWords'

/**
 * Javascript identifier regexp pattern retrieved from
 * {@link} https://developer.mozilla.org/docs/Web/JavaScript/Reference/Lexical_grammar#identifiers
 */
const validTypescriptIdentifierRegExp =
  /^[$_\p{ID_Start}][$\u200c\u200d\p{ID_Continue}]*$/u

/**
 * Escape name for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
export const escapeName = (value: string): string => {
  if (value || value === '') {
    const validName = validTypescriptIdentifierRegExp.test(value)
    if (!validName || value.match(reservedWordsRegExp)) {
      return `'${value}'`
    }
  }
  return value
}

/**
 * Unescape name for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
export const unescapeName = (value: string): string => {
  if (value && value.startsWith("'") && value.endsWith("'")) {
    return value.slice(1, value.length - 1)
  }
  return value
}

/**
 * Escape comment for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
export const escapeComment = (value: string) =>
  value
    .replace(/\*\//g, '*')
    .replace(/\/\*/g, '*')
    .replace(/\r?\n(.*)/g, (_l, w) => EOL + w.trim())
