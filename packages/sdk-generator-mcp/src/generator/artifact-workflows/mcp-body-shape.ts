/**
 * Decides whether the served MCP runtime (`mcp-runtime.ts`) can send a
 * request body of one media type the way the contract describes it.
 * `mcp.ts` calls `requireSendableBody` and skips an operation with
 * `MCP_BODY_SHAPE_UNSUPPORTED` and the sentence built here when it cannot.
 *
 * A form-urlencoded body may hold nested objects, arrays and arrays of
 * objects: the runtime writes them like the SDK transport does (bracket
 * notation, or the field's declared `style` and `explode`; see
 * `mcp-form-fields.ts`), so those operations are tools (issue 66). What
 * remains unsupported:
 *
 * - a form body that is not one plain object (a scalar, an array, or
 *   `allOf` / `anyOf` / `oneOf` at its root), since its field names are not
 *   fixed;
 * - a file inside a form-urlencoded body, which has no text form;
 * - a multipart file below the first level of a field, since a part is one
 *   field or one item of an array field;
 * - an `application/octet-stream` body that is not a binary string, a
 *   `text/plain` body that is not a string, and a file inside a body of
 *   another media type, such as JSON.
 *
 * `bodyShapeProblem` is pure; `requireSendableBody` throws the workflow
 * failure the generator's schema builder already uses. `$ref` schemas are
 * resolved against the given document.
 */
import {
  record,
  workflowFailure,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { resolveObject } from '@specemit/sdk-generator-shared/specification.utils'

/** Media types whose body is a set of named fields. */
const formMediaTypes = [
  'multipart/form-data',
  'application/x-www-form-urlencoded',
]

/** Keywords whose values are data, not subschemas. */
const dataKeywords = ['example', 'examples', 'default', 'enum', 'const']

/** Keywords that combine subschemas. */
const combinators = ['allOf', 'anyOf', 'oneOf']

/**
 * Tell whether a schema is a file.
 * @param document - Contract document used to resolve references.
 * @param value - Schema or reference.
 * @returns True for a string with `format: binary`.
 */
const isBinary = (document: JsonObject, value: JsonObject[string]): boolean => {
  const schema = resolveObject(document, value)
  return schema.type === 'string' && schema.format === 'binary'
}

/**
 * Tell whether a schema holds a file at some depth.
 * @param document - Contract document used to resolve references.
 * @param value - Schema or reference, or a non-schema JSON value, which holds no file.
 * @param seen - Values already visited on this path, to stop at reference cycles.
 * @returns True when the schema or one of its subschemas has `format: binary`; examples, defaults and enumerated values are not searched.
 */
const containsBinary = (
  document: JsonObject,
  value: JsonObject[string],
  seen: ReadonlySet<JsonObject[string]> = new Set(),
): boolean => {
  if (seen.has(value)) return false
  const next = new Set(seen).add(value)
  const schema = resolveObject(document, value)
  if (schema.format === 'binary') return true
  return Object.entries(schema).some(([key, child]) => {
    if (dataKeywords.includes(key)) return false
    if (Array.isArray(child))
      return child.some((item) => containsBinary(document, item, next))
    return typeof child === 'object' && child !== null
      ? containsBinary(document, child, next)
      : false
  })
}

/**
 * List the schemas of a form body's fields.
 * @param document - Contract document used to resolve references.
 * @param schema - Resolved body schema, an object.
 * @returns One schema per declared property and for `additionalProperties`; an array field is represented by its items, since each item is sent on its own.
 */
const fieldSchemas = (document: JsonObject, schema: JsonObject): JsonObject[] =>
  [
    ...Object.values(record(schema.properties)),
    ...(typeof schema.additionalProperties === 'object'
      ? [schema.additionalProperties]
      : []),
  ].map((value) => {
    const field = resolveObject(document, value)
    return field.type === 'array' ? resolveObject(document, field.items) : field
  })

/**
 * Explain why a form body cannot be sent.
 * @param document - Contract document used to resolve references.
 * @param schema - Resolved body schema.
 * @param media - `multipart/form-data` or `application/x-www-form-urlencoded`.
 * @returns The reason, or `undefined` when the runtime can send every field.
 */
const formProblem = (
  document: JsonObject,
  schema: JsonObject,
  media: string,
): string | undefined => {
  if (schema.type !== 'object' || combinators.some((key) => schema[key]))
    return `A ${media} body must be one plain object with named fields; this one is not, or is built with allOf, anyOf or oneOf.`
  const fields = fieldSchemas(document, schema)
  if (media !== 'multipart/form-data')
    return fields.some((field) => containsBinary(document, field))
      ? 'A form-urlencoded body cannot carry a file (format: binary); only multipart/form-data can.'
      : undefined
  return fields.some(
    (field) => !isBinary(document, field) && containsBinary(document, field),
  )
    ? 'A multipart field holds a file inside a nested object; a file can only be a field or an item of an array field.'
    : undefined
}

/**
 * Explain why the runtime cannot send a request body as its media type.
 * @param document - Contract document used to resolve references.
 * @param schema - Resolved schema of the request body.
 * @param media - Selected request media type, without parameters.
 * @returns One sentence naming the unsupported shape, or `undefined` when the body can be sent. See the module overview for the shapes.
 */
export const bodyShapeProblem = (
  document: JsonObject,
  schema: JsonObject,
  media: string,
): string | undefined => {
  if (media === 'application/octet-stream')
    return isBinary(document, schema)
      ? undefined
      : 'An application/octet-stream body must be a string with format: binary.'
  if (media === 'text/plain' && schema.type !== 'string')
    return 'A text/plain body must be a string.'
  if (formMediaTypes.includes(media))
    return formProblem(document, schema, media)
  return containsBinary(document, schema)
    ? `A file (format: binary) inside a ${media} body cannot be sent; use application/octet-stream or multipart/form-data.`
    : undefined
}

/**
 * Stop MCP generation for an operation whose body the runtime cannot send.
 * @param document - Contract document used to resolve references.
 * @param schema - Resolved schema of the request body.
 * @param media - Selected request media type, without parameters.
 * @param pointer - JSON Pointer of the operation, for the diagnostic.
 * @returns Nothing when the body can be sent.
 * @throws `ArtifactWorkflowError` with code `MCP_BODY_SHAPE_UNSUPPORTED` and the sentence from `bodyShapeProblem`; `mcp.ts` turns it into a skipped operation, or a failed run with `--strict`.
 */
export const requireSendableBody = (
  document: JsonObject,
  schema: JsonObject,
  media: string,
  pointer: string,
): void => {
  const problem = bodyShapeProblem(document, schema, media)
  if (problem !== undefined)
    throw workflowFailure(
      'MCP_BODY_SHAPE_UNSUPPORTED',
      'mcp-schema',
      problem,
      pointer,
    )
}
