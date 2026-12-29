/**
 * Builds the operation index of a canonical OpenAPI document. Each HTTP method
 * of each path becomes one `ContractOperation`, in sorted path order, with a
 * documentation key and a generator-safe identifier. The operations whose
 * identifier differs from the `operationId` the author wrote are reported in
 * grouped diagnostics, and
 * a document with more operations than the configured limit is rejected by
 * throwing an `ArtifactWorkflowError` for the calling workflow to translate.
 */
import {
  createMethodPathOperationKey,
  resolveDocumentationOperationIdentities,
} from '@specemit/sdk-generator-shared/generator/generate/docs/ids'
import {
  artifactLimits,
  type ArtifactDiagnostic,
  type ContractOperation,
  type JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { workflowFailure } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import {
  assignOperationId,
  collectEntries,
  toContractOperation,
} from './operation-projection'
import {
  operationIdDiagnostics,
  type OperationIdAssignment,
} from './operation-id-diagnostics'

/**
 * Index OpenAPI methods in deterministic order, resolving inherited parameters and stable operation identities.
 * @param document - Canonical OpenAPI document whose `paths` are indexed.
 * @param diagnostics - Receives at most two grouped `info` findings: one for
 * the operations whose identifier was generated and one for those whose
 * `operationId` was normalized; see `operation-id-diagnostics.ts`.
 * @returns One operation per path and method, sorted by path.
 * @throws ArtifactWorkflowError when the document has more operations than
 * `artifactLimits.operations`.
 */
export const extractOperations = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[] = [],
): ContractOperation[] => {
  const entries = collectEntries(document)
  if (entries.length > artifactLimits.operations)
    throw workflowFailure(
      'OPERATION_LIMIT',
      'normalize',
      'Too many operations.',
      undefined,
      413,
    )
  const identities = resolveDocumentationOperationIdentities(
    entries.map((entry) => ({
      method: entry.method,
      path: entry.route,
      ...(typeof entry.operation.operationId === 'string'
        ? { operationId: entry.operation.operationId }
        : {}),
    })),
  )
  const used = new Set<string>()
  const assignments: OperationIdAssignment[] = []
  const operations = entries.map((entry, index) => {
    const identity = identities[index]!
    const key =
      identity.key ?? createMethodPathOperationKey(entry.method, entry.route)!
    const operationId = assignOperationId(
      entry,
      identity.source === 'operation-id',
      used,
    )
    const contract = toContractOperation(document, entry, key, operationId)
    const sourceId = entry.operation.operationId
    if (operationId !== sourceId)
      assignments.push({
        method: entry.method,
        path: entry.route,
        pointer: contract.pointer,
        operationId,
        ...(typeof sourceId === 'string' && sourceId ? { sourceId } : {}),
      })
    return contract
  })
  diagnostics.push(...operationIdDiagnostics(assignments))
  return operations
}
