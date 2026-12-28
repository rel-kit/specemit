/**
 * Renders the validator expression for a JSON Schema 2020-12 tuple, the
 * `prefixItems` form that canonicalization also produces from draft-04
 * array-form `items`. `createMcpSchemaEmitter` emits each position and the
 * rest schema with its own recursion and passes the resulting source strings
 * here, so this module only chooses the Zod or Valibot tuple call.
 *
 * `prefixItems` constrains the positions an array happens to have: a shorter
 * array is valid, and further elements are allowed unless `items` forbids
 * them. Every position is therefore optional, and the rest schema is omitted
 * only for `items: false`.
 */
import type { SchemaBackend } from './schemaEmitter.types'

/**
 * Build the tuple validator for a `prefixItems` schema.
 * @param backend - Validator library the generated module imports.
 * @param positions - Emitted schema source for each `prefixItems` entry, in order.
 * @param rest - Emitted schema source for elements after the positions, or
 * `undefined` when `items` is `false` and no further element is allowed.
 * @returns Source for a tuple whose positions are optional.
 */
export const emitTupleSchema = (
  backend: SchemaBackend,
  positions: readonly string[],
  rest: string | undefined,
): string => {
  if (backend === 'zod') {
    const entries = positions.map((position) => `${position}.optional()`)
    const tuple = `[${entries.join(', ')}]`
    return rest === undefined
      ? `z.tuple(${tuple})`
      : `z.tuple(${tuple}, ${rest})`
  }
  const entries = positions.map((position) => `v.optional(${position})`)
  const tuple = `[${entries.join(', ')}]`
  return rest === undefined
    ? `v.strictTuple(${tuple})`
    : `v.tupleWithRest(${tuple}, ${rest})`
}
