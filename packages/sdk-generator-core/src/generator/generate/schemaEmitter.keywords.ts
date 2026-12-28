/**
 * Keyword policy for the validator emitter in `schemaEmitter.ts`. Real-world
 * contracts carry JSON Schema keywords the emitter has no validator call for;
 * this module decides what each of them means for generation so that one
 * keyword never fails a whole target:
 *
 * - annotations (`contentEncoding`, `contentMediaType`, `$comment`, ...) say
 *   nothing a validator can check and are ignored without a finding;
 * - `nullable: false` restates the default and is removed;
 * - a schema with constraints but no `type` gets the one type its keywords
 *   imply (`required` implies an object, `maxLength` a string), or the type
 *   shared by its `enum` values;
 * - a `pattern` ECMAScript cannot compile is detected so it can be left out.
 *
 * Every function is pure. Keywords that narrow a value and cannot be emitted
 * are reported through `schemaEmitter.diagnostics.ts`, not here.
 */
import type { JsonObject } from './schemaEmitter.types'

/** Keywords that describe a value without constraining it. */
export const inertKeywords: ReadonlySet<string> = new Set([
  'contentEncoding',
  'contentMediaType',
  'contentSchema',
  '$comment',
  '$defs',
  'definitions',
  '$dynamicAnchor',
  '$vocabulary',
])

/** Keywords whose value is one sub-schema kept in the projected JSON Schema. */
export const projectedSchemaKeywords: ReadonlySet<string> = new Set([
  'items',
  'additionalProperties',
  'not',
  'propertyNames',
])

/**
 * Tell whether a `pattern` compiles the way the generated validator compiles it.
 * @param pattern - The schema's `pattern` source.
 * @returns False for a pattern ECMAScript rejects under the `u` flag, such as PCRE syntax.
 */
export const isUnicodePattern = (pattern: string): boolean => {
  try {
    new RegExp(pattern, 'u')
    return true
  } catch {
    return false
  }
}

/** Constraint keywords grouped by the only instance type they apply to. */
const keywordTypes: ReadonlyArray<readonly [string, ReadonlyArray<string>]> = [
  ['object', ['required', 'minProperties', 'maxProperties']],
  ['array', ['minItems', 'maxItems', 'uniqueItems']],
  ['string', ['minLength', 'maxLength', 'pattern']],
  [
    'number',
    [
      'minimum',
      'maximum',
      'exclusiveMinimum',
      'exclusiveMaximum',
      'multipleOf',
    ],
  ],
]

/** OpenAPI `format` values that describe a number rather than a string. */
const numericFormats: ReadonlySet<string> = new Set([
  'int32',
  'int64',
  'float',
  'double',
])

/**
 * Remove keywords that restate a default, so they are not mistaken for
 * constraints that need a type.
 * @param schema - Schema copy owned by the emitter; mutated in place.
 * @returns Nothing.
 */
export const dropRestatedDefaults = (schema: JsonObject): void => {
  // `nullable: false` is the default; only `nullable: true` changes the type.
  if (schema.nullable !== true) delete schema.nullable
}

/**
 * Type implied by a `format` that stands without any other constraint.
 * @param format - The schema's `format` value, when it is a string.
 * @returns `number` for the OpenAPI numeric formats, otherwise `string`.
 */
const formatType = (format: string): string =>
  numericFormats.has(format) ? 'number' : 'string'

/**
 * Infer the type of a schema that declares none.
 * @param schema - Schema without a `type` keyword.
 * @returns `object` or `array` when the schema has structural keywords, the
 * single type its constraint keywords apply to, the type of a lone `format`,
 * or `undefined` when nothing implies a type or the keywords disagree.
 * @remarks
 * JSON Schema applies a constraint only to instances of its own type, so the
 * inferred validator also rejects values of other types. Authors write these
 * keywords next to an `allOf` or `$ref` of that type, where the difference
 * cannot be observed.
 */
export const inferSchemaType = (schema: JsonObject): string | undefined => {
  if (schema.properties || schema.additionalProperties !== undefined)
    return 'object'
  if (schema.items || schema.prefixItems) return 'array'
  const implied = keywordTypes
    .filter(([, keywords]) => keywords.some((key) => schema[key] !== undefined))
    .map(([type]) => type)
  if (implied.length === 1) return implied[0]
  if (implied.length > 1) return undefined
  return typeof schema.format === 'string'
    ? formatType(schema.format)
    : undefined
}

/** JSON Schema type names of the scalar values an `enum` can list. */
const scalarTypes: Readonly<Record<string, string>> = {
  string: 'string',
  number: 'number',
  boolean: 'boolean',
}

/**
 * Give the constraints that accompany an untyped `enum` the type of its values.
 * @param constraints - The schema without its `enum` keyword.
 * @param values - The `enum` values.
 * @returns `constraints` unchanged when it declares a type or the values do
 * not share one scalar type; otherwise a copy carrying that type.
 */
export const withEnumType = (
  constraints: JsonObject,
  values: ReadonlyArray<JsonObject[string]>,
): JsonObject => {
  if (constraints.type !== undefined) return constraints
  const types = new Set(values.map((value) => scalarTypes[typeof value]))
  const [type] = [...types]
  return types.size === 1 && type !== undefined
    ? { ...constraints, type }
    : constraints
}
