/**
 * Checks that every local `$ref` in a contract resolves within the configured
 * depth and that no schema relies on `$dynamicRef`, which the generators cannot
 * follow. It runs on the uploaded document and again on the canonical one, and
 * reports the first offending pointer by throwing an `ArtifactWorkflowError`
 * that `canonicalizeSpecification` moves into the Effect failure channel.
 */
import { resolvePointer } from '@specemit/sdk-generator-shared/specification.utils'
import {
  artifactLimits,
  type JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import {
  record,
  workflowError,
  workflowFailure,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { visitContractObjects } from './contract-traversal'
import type { ContractValue } from './specification.types'

/**
 * Follow a chain of references until it reaches a non-reference target.
 * @param document - Contract the references resolve against.
 * @param start - First `$ref` value of the chain.
 * @param pointer - JSON Pointer of the object holding `start`.
 * @returns Nothing when the chain resolves or loops back on itself.
 * @throws ArtifactWorkflowError when a target is missing or external, or when
 * the chain is longer than `artifactLimits.referenceDepth`.
 */
const assertReferenceChain = (
  document: JsonObject,
  start: string,
  pointer: string,
): void => {
  const seen = new Set<string>()
  let reference: ContractValue = start
  while (typeof reference === 'string' && !seen.has(reference)) {
    if (seen.size >= artifactLimits.referenceDepth)
      throw workflowFailure(
        'OPENAPI_REFERENCE_DEPTH',
        'references',
        'Reference traversal limit exceeded.',
        pointer,
        413,
      )
    seen.add(reference)
    reference = record(resolvePointer(document, reference)).$ref
  }
}

/**
 * Validate local contract references while treating example and extension payloads as inert data.
 * @param document - Contract whose `$ref` chains are followed in place.
 * @returns Nothing when every reference is usable.
 * @throws ArtifactWorkflowError naming `<pointer>/$ref` for an unusable
 * reference, or the schema pointer for a `$dynamicRef`.
 */
export const assertSafeReferences = (document: JsonObject): void =>
  visitContractObjects(document, (node, pointer) => {
    if (typeof node.$dynamicRef === 'string')
      throw workflowFailure(
        'OPENAPI_DYNAMIC_REF_UNSUPPORTED',
        'references',
        'Dynamic references are not supported.',
        pointer,
      )
    if (typeof node.$ref !== 'string') return
    try {
      assertReferenceChain(document, node.$ref, pointer)
    } catch (error) {
      // Re-point the failure at the reference itself, not at its target.
      const failure = workflowError(error, 'references')
      throw workflowFailure(
        failure.code,
        failure.phase,
        failure.message,
        `${pointer}/$ref`,
      )
    }
  })
