/**
 * Turns the selected operations into tool models one at a time, so a single
 * operation with no faithful tool mapping no longer fails the whole server.
 * `mapMcpTools` adapts each operation's parameters (`mcp-parameter-adaptation.ts`),
 * asks the caller's schema builder for its model, and on a schema failure
 * either records the operation as skipped (a warning with the original code,
 * pointer and operation id) or fails, as `ToolMappingPolicy` decides: strict
 * runs and operations selected by name keep the original error. It also fails
 * when no tool is left. `generateMcpProgram` in `mcp.ts` generates from the
 * returned tools; skipped operations never reach the SDK or the server.
 * Failures are `ArtifactWorkflowError`; anything the schema builder throws that
 * is not a schema failure is passed on unchanged.
 */
import * as Effect from 'effect/Effect'
import {
  ArtifactWorkflowError,
  workflowError,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { mcpAuthentication } from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-options'
import type { AuthMapping } from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-options'
import type {
  CanonicalOpenApi,
  ContractOperation,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { adaptMcpParameters } from './mcp-parameter-adaptation'
import {
  noToolsFailure,
  skipDiagnostic,
  skippedOperation,
} from './mcp-tool-skips'
import type {
  ToolMapping,
  ToolMappingInput,
  ToolMappingOutcome,
  ToolMappingPolicy,
} from './mcp-tool-mapping.types'
export type * from './mcp-tool-mapping.types'

/** Phase of the failures that mean "this operation has no tool mapping". */
const schemaPhase = 'mcp-schema'

/**
 * Whether a failed operation is left out instead of failing the run.
 * @param error - Failure of the schema builder.
 * @param operation - Operation that failed.
 * @param policy - Strictness and the operations selected by name.
 * @returns `true` for a schema failure of an operation the caller did not name, outside strict mode.
 */
const skippable = (
  error: ArtifactWorkflowError,
  operation: ContractOperation,
  policy: ToolMappingPolicy,
): boolean =>
  error.phase === schemaPhase &&
  !policy.strict &&
  ![operation.operationId, operation.key, operation.originalOperationId].some(
    (id) => id !== undefined && policy.explicitOperationIds.includes(id),
  )

/**
 * Credential mappings of a set of operations.
 * @param canonical - Canonical contract with the security schemes.
 * @param operations - Operations whose requirements are mapped.
 * @returns The mappings; fails with `ArtifactWorkflowError` for an unsupported or colliding scheme.
 */
const authentication = (
  canonical: CanonicalOpenApi,
  operations: ReadonlyArray<ContractOperation>,
) =>
  Effect.try({
    try: () => mcpAuthentication(canonical, operations),
    catch: (cause) => workflowError(cause, 'mcp'),
  })

/**
 * Map one operation to its tool model, or record why it was skipped.
 * @typeParam Model - Tool model built by the caller's schema builder.
 * @param operation - Selected operation.
 * @param auth - Credential mappings of the whole selection.
 * @param input - Schema builder and policy.
 * @returns The outcome; fails with the original `ArtifactWorkflowError` when the policy does not allow a skip.
 */
const mapOperation = <Model>(
  operation: ContractOperation,
  auth: ReadonlyArray<AuthMapping>,
  input: ToolMappingInput<Model>,
): Effect.Effect<ToolMappingOutcome<Model>, ArtifactWorkflowError> => {
  const adapted = adaptMcpParameters(operation, {
    auth,
    document: input.document,
    omitUnsupported: !input.policy.strict,
  })
  return Effect.try({
    try: (): ToolMappingOutcome<Model> => ({
      kind: 'mapped',
      tool: {
        operation: adapted.operation,
        model: input.toModel(adapted.operation, auth),
      },
      diagnostics: adapted.diagnostics,
    }),
    catch: (cause) => workflowError(cause, 'mcp'),
  }).pipe(
    Effect.catchIf(
      (error) => skippable(error, operation, input.policy),
      (error) =>
        Effect.succeed<ToolMappingOutcome<Model>>({
          kind: 'skipped',
          skipped: skippedOperation(operation, error),
        }),
    ),
  )
}

/**
 * Map the selected operations to tools, skipping those with no faithful mapping.
 * @typeParam Model - Tool model built by the caller's schema builder.
 * @param input - Contract, selected operations, schema builder and policy.
 * @returns A lazy Effect yielding the tools (never empty), the skipped operations and the diagnostics; fails with `ArtifactWorkflowError` when the policy forbids a skip, when no operation can become a tool, or when credentials cannot be mapped.
 */
export const mapMcpTools = <Model>(
  input: ToolMappingInput<Model>,
): Effect.Effect<ToolMapping<Model>, ArtifactWorkflowError> =>
  Effect.gen(function* () {
    const selectionAuth = yield* authentication(
      input.canonical,
      input.operations,
    )
    const outcomes = yield* Effect.forEach(input.operations, (operation) =>
      mapOperation(operation, selectionAuth, input),
    )
    const mapped = outcomes.filter((outcome) => outcome.kind === 'mapped')
    const skipped = outcomes
      .filter((outcome) => outcome.kind === 'skipped')
      .map((outcome) => outcome.skipped)
    if (mapped.length === 0) return yield* noToolsFailure(skipped)
    if (skipped.length === 0)
      return {
        auth: selectionAuth,
        tools: mapped.map((outcome) => outcome.tool),
        skipped,
        diagnostics: mapped.flatMap((outcome) => outcome.diagnostics),
      }
    yield* Effect.logWarning('MCP operations skipped').pipe(
      Effect.annotateLogs({
        skipped: skipped.length,
        tools: mapped.length,
        codes: [...new Set(skipped.map((skip) => skip.code))].join(','),
      }),
    )
    // Credentials only the skipped operations needed must not be asked of the user.
    const auth = yield* authentication(
      input.canonical,
      mapped.map((outcome) => outcome.tool.operation),
    )
    return {
      auth,
      tools: mapped.map((outcome) => outcome.tool),
      skipped,
      diagnostics: [
        ...mapped.flatMap((outcome) => outcome.diagnostics),
        ...skipped.map((skip) => skipDiagnostic(skip)),
      ],
    }
  }).pipe(Effect.withSpan('mcp.mapTools'))
