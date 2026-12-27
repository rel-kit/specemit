import * as Effect from 'effect/Effect'
import type { LogLevel } from 'effect/LogLevel'
import * as References from 'effect/References'
import * as Result from 'effect/Result'

import type { CompilerError } from './compiler.errors'
import { CompilerService } from './compiler.service'
import type { CompilerServiceShape } from './compiler.types'

/** Stateless implementation cached only for the required synchronous API. */
let compatibilityCompiler: CompilerServiceShape | undefined

/** Minimum log level for synchronous facade runs; unset keeps Effect's default, which is what every existing caller gets. */
let compatibilityLogLevel: LogLevel | undefined

/**
 * Choose the minimum log level of synchronous facade runs.
 * @param level - A level, or `undefined` to restore Effect's default.
 * @remarks These runs start their own fibers, so they cannot inherit the caller's `References.MinimumLogLevel`. A host that controls logging (the `specemit` CLI) sets the level it wants once per run.
 */
export const setCompatibilityMinimumLogLevel = (
  level: LogLevel | undefined,
): void => {
  compatibilityLogLevel = level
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
 * @throws The original parser/printer exception retained by CompilerError.
 * @remarks Synchronous scheduling flushes cooperative yields. This boundary blocks; use Effect APIs for interruptible application work.
 */
export const runCompilerSync = <A>(
  program: Effect.Effect<A, CompilerError>,
): A => {
  const leveled =
    compatibilityLogLevel === undefined
      ? program
      : Effect.provideService(
          program,
          References.MinimumLogLevel,
          compatibilityLogLevel,
        )
  const result = Effect.runSync(Effect.result(leveled))
  if (Result.isFailure(result)) throw result.failure.cause
  return result.success
}
