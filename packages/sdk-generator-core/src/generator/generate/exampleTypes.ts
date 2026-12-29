/**
 * Reads the JSON types a schema declares and gives an example value one of
 * them. `exampleConformance.ts` calls `coerceType` before it looks at any
 * other keyword: a value of the wrong type is converted when that is safe
 * (`"true"` to `true`, `"5"` to `5`, a number to a string) and resampled
 * through the walk's sampler otherwise. `hasDeclaredType` is the same type
 * test without the repair, which `exampleBranches.ts` uses to tell union
 * members apart. Pure and synchronous.
 */
import type { ExampleContext } from './exampleConformance.types'
import { isNullable } from './multipartFields'
import type { ContractNode, ContractValue } from './operationContract.types'
import { inferSchemaType } from './schemaEmitter.keywords'

/**
 * Name the JSON type of a value the way a schema `type` does.
 * @param value - Example value.
 * @returns `null`, `array`, `object`, `string`, `number` or `boolean`.
 */
const jsonType = (value: ContractValue): string => {
  if (value === null) return 'null'
  return Array.isArray(value) ? 'array' : typeof value
}

/**
 * List the types a schema declares or implies.
 * @param schema - Resolved schema.
 * @returns The `type` names, or the one type its keywords imply; empty when the schema accepts any type.
 */
export const declaredTypes = (schema: ContractNode): string[] => {
  const declared = Array.isArray(schema.type) ? schema.type : [schema.type]
  const names = declared.flatMap((name) =>
    typeof name === 'string' ? [name] : [],
  )
  const implied = names.length ? undefined : inferSchemaType(schema)
  return implied ? [implied] : names
}

/**
 * Tell whether a value has one of the declared types.
 * @param types - Type names from `declaredTypes`.
 * @param value - Example value.
 * @returns True when the value's JSON type is listed; a number also counts for `integer`, whose range `exampleScalars.ts` enforces.
 */
const hasType = (types: readonly string[], value: ContractValue): boolean => {
  const actual = jsonType(value)
  return (
    types.includes(actual) || (actual === 'number' && types.includes('integer'))
  )
}

/**
 * Tell whether a schema's declared types admit a value.
 * @param schema - Resolved schema.
 * @param value - Example value.
 * @returns True when the schema declares or implies no type, or the value's JSON type is one of them; `null` also counts for a nullable schema.
 */
export const hasDeclaredType = (
  schema: ContractNode,
  value: ContractValue,
): boolean => {
  const types = declaredTypes(schema)
  if (!types.length || hasType(types, value)) return true
  return value === null && isNullable(schema)
}

/**
 * Give a value the JSON type its schema declares.
 * @param context - Contract and sampler of the walk.
 * @param schema - Resolved schema.
 * @param value - Example value.
 * @returns The value when its type is declared, a safe conversion of it, or a fresh sample; `undefined` when the sampler has no value of a declared type.
 */
export const coerceType = (
  context: ExampleContext,
  schema: ContractNode,
  value: ContractValue,
): ContractValue | undefined => {
  const types = declaredTypes(schema)
  const actual = jsonType(value)
  const numeric = types.includes('number') || types.includes('integer')
  if (!types.length || hasType(types, value)) return value
  if (actual === 'null' && isNullable(schema)) return value
  if (typeof value === 'string') {
    if (types.includes('boolean') && /^(true|false)$/.test(value))
      return value === 'true'
    if (numeric && value.trim() !== '' && Number.isFinite(Number(value)))
      return Number(value)
  }
  if (types.includes('string') && (actual === 'number' || actual === 'boolean'))
    return String(value)
  // The mistyped value may be the schema's own `example` or `default`
  // (`type: string, default: null`), so the sampler must not read them again.
  const {
    default: _default,
    example: _example,
    examples: _examples,
    ...bare
  } = schema
  const sampled = context.resample(bare)
  return sampled === undefined || hasType(types, sampled) ? sampled : undefined
}
