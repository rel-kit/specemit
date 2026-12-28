import type { Enum, Model } from '../../openapi/index'
import { ensureValidTypeScriptJavaScriptIdentifier } from '../../openapi/common/parser/sanitize'
import { unescapeName } from './escape'
import { sort } from './sort'
import { safeTypeAliasName } from './typeAliasName'
import { unique } from './unique'

/**
 * Sanitizes names of enums, so they are valid typescript identifiers of a certain form.
 *
 * 1: Replace all characters not legal as part of identifier with '_'
 * 2: Add '_' prefix if first character of enum name has character not legal for start of identifier
 * 3: Add '_' where the string transitions from lowercase to uppercase
 * 4: Transform the whole string to uppercase
 *
 * Javascript identifier regexp pattern retrieved from https://developer.mozilla.org/docs/Web/JavaScript/Reference/Lexical_grammar#identifiers
 * @param value - Value examined or transformed by the declared operation.
 * @param customName - Caller-supplied naming callback or name override.
 * @returns The `string` result.
 */
export const enumKey = (value?: string | number, customName?: string) => {
  if (customName) {
    return customName
  }
  // prefix numbers with underscore
  if (typeof value === 'number') {
    return `'_${value}'`
  }

  let key = ''
  if (typeof value === 'string') {
    key = value
      .replace(/[^$\u200c\u200d\p{ID_Continue}]/gu, '_')
      .replace(/^([^$_\p{ID_Start}])/u, '_$1')
      .replace(/(\p{Lowercase})(\p{Uppercase}+)/gu, '$1_$2')
  }
  key = key.trim()
  if (!key) {
    key = 'empty_string'
  }
  return key.toUpperCase()
}

/**
 * Enum union type for SDK generation.
 * @param enums - Declared enum members used to construct emitted types.
 * @returns The `string` result.
 */
export const enumUnionType = (enums: Enum[]) =>
  enums
    .map((enumerator) => enumValue(enumerator.value, true))
    .filter(unique)
    .join(' | ')

/**
 * Enum value for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @param union - Parsed union alternatives retained during type projection.
 * @returns The `string | number | undefined` result.
 */
export const enumValue = (value?: string | number, union: boolean = false) => {
  if (typeof value === 'string') {
    if (value.includes("'") && union) {
      return `"${value}"`
    }
    return `'${value}'`
  }
  return value
}

/**
 * Enum entry for SDK generation.
 * @param enumerator - Selected enum member and its emitted value.
 * @returns The `{ key: string; value: string | number | undefined; }` result.
 */
export const enumEntry = (enumerator: Enum) => {
  const key = enumKey(enumerator.value, enumerator.customName)
  const value = enumValue(enumerator.value)
  return { key, value }
}

/**
 * Represent enum in `meta` object for deduplication
 * @param model - Generator model retaining schema metadata and reference identities.
 * @returns The `import("packages/sdk-generator/src/openapi/common/interfaces/client").ModelMeta` result.
 */
export const enumMeta = (model: Model): Required<Model>['meta'] => {
  // serialize enum values in namespace for quick lookup
  const serialized = model.enum
    .map((enumerator) => enumEntry(enumerator))
    .sort((a, b) => sort(a.key, b.key))
    .map((enumerator) => `${enumerator.key}=${enumerator.value}`)
    .join('&')
  return {
    $ref: `enum/${model.name}/${serialized}`,
    name: safeTypeAliasName(
      ensureValidTypeScriptJavaScriptIdentifier(unescapeName(model.name)),
    ),
  }
}
