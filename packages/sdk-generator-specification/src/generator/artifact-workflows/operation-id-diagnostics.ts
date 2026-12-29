/**
 * Reports the operations whose generator identifier differs from the
 * `operationId` in the contract. `extractOperations` used to add one `info`
 * finding per operation with the same sentence, so a contract without
 * `operationId`s (httpbin, 73 operations) printed 73 identical lines.
 * `operationIdDiagnostics` groups them: at most one finding for generated
 * identifiers and one for normalized ones, each with the count, the first
 * operations as examples and the JSON Pointer of the first. Pure and
 * synchronous.
 */
import type { ArtifactDiagnostic } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { OperationIdAssignment } from './operation-id-diagnostics.types'
export type * from './operation-id-diagnostics.types'

/** Operations named in a finding before the rest is counted. */
const listedOperations = 3

/**
 * Describe one assignment as an example.
 * @param assignment - Operation and its identifiers.
 * @returns `"old" is "new"` for a normalized identifier; `GET /path` for an operation without one, whose internal identifier is not a name any artifact shows.
 */
const example = ({
  method,
  path,
  operationId,
  sourceId,
}: OperationIdAssignment): string =>
  sourceId === undefined
    ? `${method.toUpperCase()} ${path}`
    : `"${sourceId}" is "${operationId}"`

/**
 * Build one grouped finding.
 * @param code - Diagnostic code of the group.
 * @param lead - Sentence start that ends before the count, such as `No operationId on`.
 * @param outcome - What was done, placed after the count, such as `names are derived from method and path`.
 * @param assignments - Operations of the group, in contract order.
 * @returns One `info` finding pointing at the first operation, or none for an empty group.
 */
const grouped = (
  code: string,
  lead: string,
  outcome: string,
  assignments: ReadonlyArray<OperationIdAssignment>,
): ArtifactDiagnostic[] => {
  const [first] = assignments
  if (first === undefined) return []
  const count = assignments.length
  const hidden = count - Math.min(count, listedOperations)
  const examples = assignments.slice(0, listedOperations).map(example)
  return [
    {
      code,
      severity: 'info',
      phase: 'normalize',
      message: `${lead} ${count} ${count === 1 ? 'operation' : 'operations'}; ${outcome}: ${examples.join(', ')}${hidden > 0 ? ` and ${hidden} more` : ''}. The source contract is unchanged.`,
      pointer: first.pointer,
    },
  ]
}

/**
 * Report the operations whose generator identifier is not their source `operationId`.
 * @param assignments - Every such operation, in contract order.
 * @returns At most two findings: `OPENAPI_OPERATION_ID_GENERATED` for operations without an `operationId`, then `OPENAPI_OPERATION_ID_NORMALIZED` for those whose `operationId` was rewritten.
 */
export const operationIdDiagnostics = (
  assignments: ReadonlyArray<OperationIdAssignment>,
): ArtifactDiagnostic[] => [
  ...grouped(
    'OPENAPI_OPERATION_ID_GENERATED',
    'No operationId on',
    'names are derived from method and path',
    assignments.filter(({ sourceId }) => sourceId === undefined),
  ),
  ...grouped(
    'OPENAPI_OPERATION_ID_NORMALIZED',
    'The operationId is not a usable identifier on',
    'a generator-safe one is used instead',
    assignments.filter(({ sourceId }) => sourceId !== undefined),
  ),
]
