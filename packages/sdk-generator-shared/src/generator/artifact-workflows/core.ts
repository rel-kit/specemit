import * as Data from 'effect/Data'
import type { ArtifactDiagnostic, JsonObject } from './types'

/**
 * Record for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `JsonObject` result.
 */
export const record = (value: unknown): JsonObject =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : {}

/**
 * Test record under the portable generator contract.
 * @param value - Value examined or transformed by the declared operation.
 * @returns True when the documented predicate holds; false otherwise.
 */
export const isRecord = (value: unknown): value is JsonObject =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

/**
 * Pointer token for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
export const pointerToken = (value: string): string =>
  value.replace(/~/g, '~0').replace(/\//g, '~1')

/**
 * Stable json for portable generator contracts.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
export const stableJson = (value: unknown): string =>
  JSON.stringify(
    value,
    (_key, child: unknown) =>
      isRecord(child)
        ? Object.fromEntries(
            Object.keys(child)
              .sort()
              .map((key) => [key, child[key]]),
          )
        : child,
    2,
  ) + '\n'

/**
 * Runtime domain representation for portable generator contracts.
 */
export class ArtifactWorkflowError extends Data.TaggedError(
  'ArtifactWorkflowError',
)<{
  /**
   * Code retained by the portable generator contract.
   */
  readonly code: string

  /**
   * Current workflow stage used for progress, attribution and duration accounting.
   */
  readonly phase: string

  /**
   * Message retained by the portable generator contract.
   */
  readonly message: string

  /**
   * Status retained by the portable generator contract.
   */
  readonly status: number

  /**
   * Ordered contract diagnostics with stable codes, severity and source attribution.
   */
  readonly diagnostics: readonly ArtifactDiagnostic[]
}> {}

/**
 * Workflow failure for portable generator contracts.
 * @param code - Code supplied to this operation under its declared contract.
 * @param phase - Workflow phase used for public progress or diagnostic attribution.
 * @param message - Human-readable diagnostic text; telemetry omits sensitive payloads.
 * @param pointer - JSON Pointer identifying the relevant source location.
 * @param status - Status selecting the transition or output branch.
 * @returns The `ArtifactWorkflowError` result.
 */
export const workflowFailure = (
  code: string,
  phase: string,
  message: string,
  pointer?: string,
  status = 422,
): ArtifactWorkflowError =>
  new ArtifactWorkflowError({
    code,
    phase,
    message,
    status,
    diagnostics: [
      {
        code,
        phase,
        severity: 'error',
        message,
        ...(pointer === undefined ? {} : { pointer }),
      },
    ],
  })

/**
 * Workflow error for portable generator contracts.
 * @param error - Failure inspected or translated at this boundary.
 * @param phase - Workflow phase used for public progress or diagnostic attribution.
 * @returns The `ArtifactWorkflowError` result.
 */
export const workflowError = (
  error: unknown,
  phase: string,
): ArtifactWorkflowError =>
  error instanceof ArtifactWorkflowError
    ? error
    : workflowFailure(
        'ARTIFACT_GENERATION_FAILED',
        phase,
        error instanceof Error ? error.message : `Artifact ${phase} failed.`,
        undefined,
        500,
      )
