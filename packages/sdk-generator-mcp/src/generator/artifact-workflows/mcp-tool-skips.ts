/**
 * The records and failures of operations that cannot become MCP tools, used by
 * `mcp-tool-mapping.ts`. A skipped operation keeps the code, pointer and
 * operation id of the schema failure that caused it, so the warning names the
 * same problem the failure used to. All functions are pure; `noToolsFailure`
 * returns the failure of a selection in which nothing could be mapped.
 */
import * as Effect from 'effect/Effect'
import { ArtifactWorkflowError } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type {
  ArtifactDiagnostic,
  ContractOperation,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { SkippedOperation } from './mcp-tool-mapping.types'

/** Most skipped operations listed on the failure of an empty server. */
const maxListedFailures = 20

/**
 * Record one operation that has no tool mapping.
 * @param operation - Operation as selected, before parameter adaptation.
 * @param error - Schema failure that explains why.
 * @returns The record with the failure's code and message.
 */
export const skippedOperation = (
  operation: ContractOperation,
  error: ArtifactWorkflowError,
): SkippedOperation => ({
  operationId: operation.operationId,
  method: operation.method.toUpperCase(),
  path: operation.path,
  pointer: operation.pointer,
  code: error.code,
  message: error.message,
})

/**
 * Diagnostic of one skipped operation.
 * @param skipped - Skipped operation.
 * @param severity - `warning` when the server is generated without it, `error` when nothing is left.
 * @returns The diagnostic with the original code, the pointer and the operation id.
 */
export const skipDiagnostic = (
  skipped: SkippedOperation,
  severity: 'warning' | 'error' = 'warning',
): ArtifactDiagnostic => ({
  code: skipped.code,
  phase: 'mcp-schema',
  severity,
  operationId: skipped.operationId,
  pointer: skipped.pointer,
  message: `${severity === 'warning' ? 'Skipped ' : ''}${skipped.method} ${skipped.path}: ${skipped.message}`,
})

/**
 * Fail because no selected operation can become a tool.
 * @param skipped - Every selected operation, each with its reason; not empty.
 * @returns A failed Effect carrying the first reason's code and up to 20 reasons as error diagnostics.
 */
export const noToolsFailure = (
  skipped: ReadonlyArray<SkippedOperation>,
): Effect.Effect<never, ArtifactWorkflowError> => {
  const first = skipped[0]
  const message =
    skipped.length === 1 && first !== undefined
      ? first.message
      : `None of the ${skipped.length} selected operations can become an MCP tool. First: ${first?.message ?? 'no operation was selected.'}`
  return Effect.fail(
    new ArtifactWorkflowError({
      code: first?.code ?? 'MCP_EMPTY_SELECTION',
      phase: 'mcp-schema',
      message,
      status: 422,
      diagnostics: skipped
        .slice(0, maxListedFailures)
        .map((skip) => skipDiagnostic(skip, 'error')),
    }),
  )
}
