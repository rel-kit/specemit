import { record, workflowFailure } from './generator/artifact-workflows/core'
import {
  artifactLimits,
  type JsonObject,
} from './generator/artifact-workflows/types'

/**
 * Resolve pointer according to the contract canonicalization contract.
 * @param document - Contract object whose OpenAPI structure and extension data must be retained.
 * @param reference - Source reference or immutable revision resolved against the supplied context.
 * @returns The `unknown` result.
 */
export const resolvePointer = (
  document: JsonObject,
  reference: string,
): unknown => {
  if (reference === '#') return document
  if (!reference.startsWith('#/'))
    throw workflowFailure(
      'OPENAPI_EXTERNAL_REF_BLOCKED',
      'references',
      'Only internal JSON Pointer references are supported.',
    )
  let value: unknown = document
  for (const token of reference.slice(2).split('/')) {
    let key: string
    try {
      key = decodeURIComponent(token).replace(/~1/g, '/').replace(/~0/g, '~')
    } catch {
      throw workflowFailure(
        'OPENAPI_INVALID_REFERENCE',
        'references',
        'Invalid reference encoding.',
      )
    }
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, key))
      throw workflowFailure(
        'OPENAPI_REFERENCE_NOT_FOUND',
        'references',
        'Internal reference does not exist.',
        reference.slice(1),
      )
    value = (value as JsonObject)[key]
  }
  return value
}

/**
 * Resolve object according to the contract canonicalization contract.
 * @param document - Contract object whose OpenAPI structure and extension data must be retained.
 * @param value - Value examined or transformed by the declared operation.
 * @param seen - Invocation-local visited identities used to avoid repeated traversal.
 * @returns The `JsonObject` result.
 */
export const resolveObject = (
  document: JsonObject,
  value: unknown,
  seen = new Set<string>(),
): JsonObject => {
  const object = record(value)
  if (typeof object.$ref !== 'string') return object
  if (seen.has(object.$ref))
    throw workflowFailure(
      'OPENAPI_REFERENCE_CYCLE',
      'references',
      'A reference object cannot resolve to itself.',
    )
  if (seen.size >= artifactLimits.referenceDepth)
    throw workflowFailure(
      'OPENAPI_REFERENCE_DEPTH',
      'references',
      'Reference traversal limit exceeded.',
      undefined,
      413,
    )
  const next = new Set(seen).add(object.$ref)
  const { $ref: reference, ...siblings } = object
  return {
    ...resolveObject(document, resolvePointer(document, reference), next),
    ...siblings,
  }
}
