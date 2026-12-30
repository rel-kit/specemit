/**
 * Synchronous facade over CompilerService, for the `TypeScriptFile` and printer
 * helpers that must return plain values. Every call starts its own fiber with
 * `Effect.runSync`, so nothing is inherited from the calling fiber: a host that
 * controls logging hands its settings over through `setCompatibilityLogging`
 * before generating, and without them Effect's defaults apply. Failures are
 * rethrown as the original parser, printer or option-validation error.
 */
import * as Effect from 'effect/Effect'
import * as References from 'effect/References'
import * as Result from 'effect/Result'

import type { CompilerError } from './compiler.errors'
import { CompilerService } from './compiler.service'
import type {
  CompatibilityLogging,
  CompilerServiceShape,
} from './compiler.types'

/** Stateless implementation cached only for the required synchronous API. */
let compatibilityCompiler: CompilerServiceShape | undefined

/** Logging of synchronous facade runs; unset keeps Effect's defaults, which is what every library caller gets. */
let compatibilityLogging: CompatibilityLogging | undefined

/**
 * Choose the minimum log level and the output stream of synchronous facade runs.
 * @param logging - Both settings, or `undefined` to restore Effect's defaults (`Info` and above, on stdout).
 * @remarks These runs start their own fibers, so they cannot inherit the caller's `References.MinimumLogLevel` or `References.LogToStderr`. A host that controls logging (the `specemit` CLI) sets both before generating; they apply to the whole process until replaced or cleared.
 */
export const setCompatibilityLogging = (
  logging: CompatibilityLogging | undefined,
): void => {
  compatibilityLogging = logging
}

/**
 * Acquire the synchronous facade's stateless implementation once.
 * @returns The shared compiler implementation; each file still allocates its own state.
 * @remarks Effect callers should provide CompilerService.layer to inherit their runtime diagnostics.
 */
export const getCompatibilityCompiler = (): CompilerServiceShape => {
  compatibilityCompiler ??= Effect.runSync(CompilerService.make())
  return compatibilityCompiler
}

/**
 * Execute at a legacy synchronous boundary and rethrow the original boundary error.
 * @typeParam A - Successful synchronous result.
 * @param program - A self-contained compiler effect; real asynchronous adapters are excluded.
 * @returns The successful value without adding a second instrumentation layer.
 * @throws The original parser, printer or option-validation error retained by CompilerError.
 * @remarks Synchronous scheduling flushes cooperative yields. This boundary blocks; use Effect APIs for interruptible application work.
 */
export const runCompilerSync = <A>(
  program: Effect.Effect<A, CompilerError>,
): A => {
  const aligned =
    compatibilityLogging === undefined
      ? program
      : program.pipe(
          Effect.provideService(
            References.MinimumLogLevel,
            compatibilityLogging.minimumLogLevel,
          ),
          Effect.provideService(
            References.LogToStderr,
            compatibilityLogging.logToStderr,
          ),
        )
  const result = Effect.runSync(Effect.result(aligned))
  if (Result.isFailure(result)) throw result.failure.cause
  return result.success
}
