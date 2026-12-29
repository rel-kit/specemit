/**
 * Finds the inline body parameter of a Swagger 2.0 operation and tells
 * whether its schema describes structured data: an object or an array, as
 * opposed to a string, a file or no schema at all. `swagger-consumes.ts`
 * asks this before it replaces a wildcard-only `consumes` by
 * `application/json` (issue 59): JSON is the right encoding for an object,
 * while a raw string or binary upload under the any-type range must stay as
 * the caller supplies it. Schemas are read from the source document before
 * the upgrade; a `$ref` is followed through local references only, for a
 * bounded number of steps, so a reference cycle ends as "not structured".
 * Pure and synchronous.
 */
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import {
  isRecord,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { ContractValue } from './specification.types'

/** Longest chain of `$ref` steps followed before a schema counts as unresolved. */
const maxReferenceSteps = 16

/** Keywords that make a schema without `type` an object or array schema. */
const structureKeywords = [
  'properties',
  'additionalProperties',
  'items',
  'allOf',
]

/**
 * Follow a local JSON reference.
 * @param source - Swagger 2.0 document the reference points into.
 * @param reference - A `$ref` value such as `#/definitions/Pod`.
 * @returns The referenced value, or `undefined` for a remote or dangling reference.
 */
const resolveLocal = (source: JsonObject, reference: string): ContractValue => {
  if (!reference.startsWith('#/')) return undefined
  return reference
    .slice(2)
    .split('/')
    .map((token) => token.replace(/~1/g, '/').replace(/~0/g, '~'))
    .reduce<ContractValue>(
      (node, token) => (isRecord(node) ? node[token] : undefined),
      source,
    )
}

/**
 * Tell whether a schema describes an object or an array.
 * @param source - Swagger 2.0 document, used to follow `$ref`.
 * @param schema - Schema of a body parameter as written; may be absent.
 * @returns True for `type: object`, `type: array` and an untyped schema with object or array keywords, after following references. False for a missing schema, scalars, `type: file` and anything unresolved.
 */
export const isStructuredSchema = (
  source: JsonObject,
  schema: ContractValue,
): boolean => {
  let current = schema
  for (let step = 0; step < maxReferenceSteps; step += 1) {
    if (!isRecord(current)) return false
    if (typeof current.$ref !== 'string') break
    current = resolveLocal(source, current.$ref)
  }
  if (!isRecord(current) || typeof current.$ref === 'string') return false
  if (typeof current.type === 'string')
    return current.type === 'object' || current.type === 'array'
  const resolved = current
  return structureKeywords.some((keyword) => resolved[keyword] !== undefined)
}

/**
 * Find the body parameter an operation declares inline.
 * @param pathItem - Path Item Object that holds the operation.
 * @param operation - Operation Object.
 * @returns The first `in: body` parameter written in the operation's own list, else in the path item's; `undefined` when there is none. A reference to a shared parameter is not an inline body.
 */
export const inlineBodyParameter = (
  pathItem: JsonObject,
  operation: JsonObject,
): JsonObject | undefined =>
  [operation.parameters, pathItem.parameters]
    .flatMap((list) => (Array.isArray(list) ? list : []))
    .map((parameter) => record(parameter))
    .find((parameter) => parameter.in === 'body')
