import camelcase from 'camelcase'

import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import { isStandaloneClient } from '@specemit/sdk-generator-shared/utils/core/config'
import { refParametersPartial } from '../../../utils/core/const'
import { reservedWordsRegExp } from '@specemit/sdk-generator-shared/utils/core/reservedWords'
import { transformTypeName } from '../../../utils/core/transform'
import { isDefinitionTypeNullable } from '../../v3/parser/inferType'
import type { Type } from '@specemit/sdk-generator-shared/openapi/common/interfaces/Type'
import {
  ensureValidTypeScriptJavaScriptIdentifier,
  sanitizeOperationParameterName,
} from './sanitize'
import { stripNamespace } from './stripNamespace'

/**
 * Get mapped type for given type to basic Typescript/Javascript type.
 * @param type - Type representation used by this parser, compiler or emitter stage.
 * @param format - Source or output format selecting the parser or renderer.
 * @returns The `string | undefined` result.
 */
export const getMappedType = (
  type: string,
  format?: string | undefined,
): string | undefined => {
  if (format === 'binary') {
    return 'binary'
  }
  switch (type) {
    case 'any':
    case 'object':
      return 'unknown'
    case 'array':
      return 'unknown[]'
    case 'boolean':
      return 'boolean'
    case 'byte':
    case 'double':
    case 'float':
    case 'int':
    case 'integer':
    case 'long':
    case 'number':
    case 'percent':
    case 'short':
      return 'number'
    case 'char':
    case 'date':
    case 'date-time':
    case 'password':
    case 'string':
    case 'uuid':
      return 'string'
    case 'file':
      return 'binary'
    case 'null':
      return 'null'
    case 'void':
      return 'void'
  }
}

/**
 * Parse any string value into a type object.
 * @param type String or String[] value like "integer", "Link[Model]" or ["string", "null"].
 * @param format String value like "binary" or "date".
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Type` result.
 */
export const getType = ({
  format,
  options,
  type = 'unknown',
}: {
  /**
   * Format retained by the openapi parsing contract.
   */
  format?: string | undefined

  /**
   * Options retained by the openapi parsing contract.
   */
  options: Pick<ParserOptions, 'client' | 'types'>

  /**
   * Type retained by the openapi parsing contract.
   */
  type?: string | string[] | undefined
}): Type => {
  const result: Type = {
    $refs: [],
    base: 'unknown',
    imports: [],
    isNullable: false,
    template: null,
    type: 'unknown',
  }

  // Special case for JSON Schema spec (december 2020, page 17),
  // that allows type to be an array of primitive types...
  if (Array.isArray(type)) {
    const joinedType = type
      .filter((value) => value !== 'null')
      .map((value) => getMappedType(value, format))
      .filter(Boolean)
      .join(' | ')
    result.type = joinedType
    result.base = joinedType
    result.isNullable = isDefinitionTypeNullable({ type })
    return result
  }

  const mapped = getMappedType(type, format)
  if (mapped) {
    result.type = mapped
    result.base = mapped
    return result
  }

  const typeWithoutNamespace = decodeURIComponent(stripNamespace(type))

  if (/\[.*\]$/g.test(typeWithoutNamespace)) {
    const matches = typeWithoutNamespace.match(/(.*?)\[(.*)\]$/)
    if (matches?.[1] !== undefined && matches[2] !== undefined) {
      const match1 = getType({
        options,
        type: ensureValidTypeScriptJavaScriptIdentifier(matches[1]),
      })
      const match2 = getType({
        options,
        type: ensureValidTypeScriptJavaScriptIdentifier(matches[2]),
      })

      if (match1.type === 'unknown[]') {
        result.type = `${match2.type}[]`
        result.base = `${match2.type}`
        match1.$refs = []
        match1.imports = []
      } else if (match2.type) {
        result.type = `${match1.type}<${match2.type}>`
        result.base = match1.type
        result.template = match2.type
      } else {
        result.type = match1.type
        result.base = match1.type
        result.template = match1.type
      }

      result.$refs = [...result.$refs, ...match1.$refs, ...match2.$refs]
      result.imports = [...result.imports, ...match1.imports, ...match2.imports]
      return result
    }
  }

  if (typeWithoutNamespace) {
    let encodedType = transformTypeName(
      ensureValidTypeScriptJavaScriptIdentifier(typeWithoutNamespace),
      options,
    )
    if (type.startsWith(refParametersPartial)) {
      // prefix parameter names to avoid conflicts, assuming people are mostly
      // interested in importing schema types and don't care about this naming
      encodedType = `Parameter${encodedType}`
    }
    result.type = encodedType
    result.base = encodedType
    if (type.startsWith('#')) {
      result.$refs = [...result.$refs, decodeURIComponent(type)]
    }
    result.imports = [...result.imports, encodedType]
    return result
  }

  return result
}

/**
 * Replaces any invalid characters from a parameter name.
 * For example: 'filter.someProperty' becomes 'filterSomeProperty'.
 * @param value - Value examined or transformed by the declared operation.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string` result.
 */
export const transformTypeKeyName = (
  value: string,
  options: Pick<ParserOptions, 'client'>,
): string => {
  // do not transform anything for standalone clients
  if (isStandaloneClient(options.client)) {
    return value
  }

  const clean = sanitizeOperationParameterName(value).trim()
  const name = camelcase(clean).replace(reservedWordsRegExp, '_$1')
  return name
}
