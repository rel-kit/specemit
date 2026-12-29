/**
 * Lookup tables for `modelJsonSchema.ts`, which projects parsed models into
 * the JSON Schema the validator emitter reads: the name the parser gives an
 * object's index-signature entry, the JSON Schema spelling of each
 * composition, the validation keywords a model carries unchanged, and the
 * schema of each scalar type name. The tables are constant data with no
 * behavior of their own.
 */
import type { JsonObject } from './oop.types'

/** Property name the parser gives the index-signature entry of an object. */
export const indexSignatureName = '[key: string]'

/** JSON Schema keyword for each composition a model can export. */
export const compositionKeywords = {
  'all-of': 'allOf',
  'any-of': 'anyOf',
  'one-of': 'oneOf',
} as const

/** Validation keywords a model carries under the same name as JSON Schema. */
export const constraintKeywords = [
  'format',
  'minimum',
  'maximum',
  'multipleOf',
  'minLength',
  'maxLength',
  'pattern',
  'minItems',
  'maxItems',
  'uniqueItems',
  'minProperties',
  'maxProperties',
] as const

/** JSON Schema of each scalar type name the parser assigns to a model. */
export const scalarSchemas: Readonly<Record<string, JsonObject>> = {
  void: { type: 'null' },
  null: { type: 'null' },
  number: { type: 'number' },
  boolean: { type: 'boolean' },
  string: { type: 'string' },
  binary: { type: 'string' },
}
