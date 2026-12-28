/**
 * Decides whether one OpenAPI parameter can be a tool input: its style must be
 * one the runtime serializes for its location, and its schema must be a scalar,
 * an array of scalars or a flat object of scalars, so there is exactly one way
 * to put it on the wire. `parameterProblem` is the single statement of that
 * rule. The schema builder in `mcp.ts` uses it to reject an operation, and
 * `mcp-parameter-adaptation.ts` uses it to leave an optional parameter out of
 * a tool instead (Stripe's `expand` is a `deepObject` array on every read
 * operation). Pure; `$ref` schemas are resolved against the given document.
 */
import { record } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { resolveObject } from '@specemit/sdk-generator-shared/specification.utils'
import type { ParameterProblem } from './mcp-parameter-support.types'
export type * from './mcp-parameter-support.types'

/** Parameter styles the runtime serializes, by location. */
const supportedStyles: Readonly<Record<string, ReadonlyArray<string>>> = {
  path: ['simple', 'label', 'matrix'],
  query: ['form', 'spaceDelimited', 'pipeDelimited', 'deepObject'],
  header: ['simple'],
  cookie: ['form'],
}

/** Keywords that combine subschemas. */
const combinators = ['allOf', 'anyOf', 'oneOf']

/**
 * Whether a schema describes one scalar value.
 * @param document - Contract document used to resolve references.
 * @param value - Schema or reference; any JSON value is accepted and non-schemas are not scalar.
 * @param seen - Schemas already visited on this path, to stop at reference cycles.
 * @returns `true` for a typed, enumerated or constant value that is neither an object nor an array, including combinations of such values.
 */
export const scalarParameter = (
  document: JsonObject,
  value: JsonObject[string],
  seen: ReadonlySet<JsonObject[string]> = new Set(),
): boolean => {
  if (seen.has(value)) return false
  const next = new Set(seen).add(value)
  const schema = resolveObject(document, value)
  const types = Array.isArray(schema.type) ? schema.type : [schema.type]
  const combined = combinators.some((key) => Array.isArray(schema[key]))
  if (
    schema.type === undefined &&
    !Array.isArray(schema.enum) &&
    !Object.hasOwn(schema, 'const') &&
    !combined
  )
    return false
  if (
    types.some((type) => ['object', 'array'].includes(String(type))) ||
    schema.properties ||
    schema.items ||
    schema.additionalProperties
  )
    return false
  return combinators.every((key) => {
    const branches = schema[key]
    return (
      !Array.isArray(branches) ||
      branches.every((child) => scalarParameter(document, child, next))
    )
  })
}

/**
 * Whether a parameter schema nests values the wire format cannot express.
 * @param document - Contract document used to resolve references.
 * @param schema - Resolved parameter schema.
 * @returns `true` for an array of non-scalars, an object with a non-scalar property or open non-scalar additional properties, or a non-scalar value.
 */
const nested = (document: JsonObject, schema: JsonObject): boolean => {
  if (schema.type === 'array') return !scalarParameter(document, schema.items)
  if (schema.type !== 'object') return !scalarParameter(document, schema)
  return (
    (schema.additionalProperties !== false &&
      !scalarParameter(document, schema.additionalProperties)) ||
    Object.values(record(schema.properties)).some(
      (value) => !scalarParameter(document, value),
    )
  )
}

/**
 * Find why a parameter cannot be a tool input.
 * @param document - Contract document used to resolve references.
 * @param parameter - OpenAPI parameter object with `in`, and optionally `style`, `explode`, `content` and `schema`.
 * @returns The problem, or `undefined` when the parameter is supported.
 */
export const parameterProblem = (
  document: JsonObject,
  parameter: JsonObject,
): ParameterProblem | undefined => {
  const styles = supportedStyles[String(parameter.in)] ?? []
  const style = String(parameter.style)
  if (
    parameter.content ||
    parameter.allowReserved === true ||
    (parameter.style !== undefined && !styles.includes(style))
  )
    return {
      code: 'MCP_PARAMETER_SERIALIZATION_UNSUPPORTED',
      message: 'Parameter serialization is unsupported.',
    }
  const schema = resolveObject(document, parameter.schema)
  const delimited = ['spaceDelimited', 'pipeDelimited'].includes(style)
  if (
    nested(document, schema) ||
    (style === 'deepObject' && schema.type !== 'object') ||
    (delimited && (schema.type !== 'array' || parameter.explode === true))
  )
    return {
      code: 'MCP_PARAMETER_SHAPE_UNSUPPORTED',
      message:
        'This parameter shape has no supported unambiguous wire serialization.',
    }
  return undefined
}
