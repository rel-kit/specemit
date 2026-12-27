import type { GeneratorSpanName } from './GeneratorTracing.types'
export type { GeneratorSpanName } from './GeneratorTracing.types'
import * as Effect from 'effect/Effect'

/**
 * Generator spans used by SDK generation.
 */
export const generatorSpans = {
  artifactPlanning: 'sdk.generator.artifactPlanning',
  artifactWriting: 'sdk.generator.artifactWriting',
  config: 'sdk.generator.configuration',
  input: 'sdk.generator.input',
  issues: 'sdk.generator.issues',
  outputProcessing: 'sdk.generator.outputProcessing',
  parse: 'sdk.generator.parse',
  run: 'sdk.generator.run',
  templates: 'sdk.generator.templates',
} as const

/**
 * With generator span for SDK generation.
 * @typeParam A - Successful value preserved by this declaration.
 * @typeParam E - Typed failure preserved by this declaration.
 * @typeParam R - Required service environment preserved by this declaration.
 * @param span - Bounded operation span name or current trace handle.
 * @param effect - Lazy workflow whose success, failure and interruption are observed.
 * @param annotations - Structured operation context after the owning redaction policy.
 * @returns A lazy `Effect.Effect<A, E, R>`; execution and interruption belong to the caller's runtime.
 */
export const withGeneratorSpan = <A, E, R>(
  span: GeneratorSpanName,
  effect: Effect.Effect<A, E, R>,
  annotations: Record<string, unknown> = {},
): Effect.Effect<A, E, R> =>
  Effect.withSpan(
    Object.keys(annotations).length
      ? Effect.gen(function* () {
          yield* Effect.annotateCurrentSpan(annotations)
          return yield* effect
        })
      : effect,
    span,
  )

/**
 * Log generator info for SDK generation.
 * @param message - Human-readable diagnostic text; telemetry omits sensitive payloads.
 * @param annotations - Structured operation context after the owning redaction policy.
 * @returns A lazy `Effect.Effect<void, never, never>`; execution and interruption belong to the caller's runtime.
 */
export const logGeneratorInfo = (
  message: string,
  annotations: Record<string, unknown> = {},
) => Effect.logInfo(message).pipe(Effect.annotateLogs(annotations))

/**
 * Log generator debug for SDK generation.
 * @param message - Human-readable diagnostic text; telemetry omits sensitive payloads.
 * @param annotations - Structured operation context after the owning redaction policy.
 * @returns A lazy `Effect.Effect<void, never, never>`; execution and interruption belong to the caller's runtime.
 */
export const logGeneratorDebug = (
  message: string,
  annotations: Record<string, unknown> = {},
) => Effect.logDebug(message).pipe(Effect.annotateLogs(annotations))

/**
 * Log generator warning for SDK generation.
 * @param message - Human-readable diagnostic text; telemetry omits sensitive payloads.
 * @param annotations - Structured operation context after the owning redaction policy.
 * @returns A lazy `Effect.Effect<void, never, never>`; execution and interruption belong to the caller's runtime.
 */
export const logGeneratorWarning = (
  message: string,
  annotations: Record<string, unknown> = {},
) => Effect.logWarning(message).pipe(Effect.annotateLogs(annotations))
