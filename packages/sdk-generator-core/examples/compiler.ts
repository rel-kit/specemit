import * as Effect from 'effect/Effect'
import { CompilerService } from '../src/generator/compiler/compiler.service'
import type { CompilerError } from '../src/generator/compiler/compiler.errors'

/**
 * Compile a type file with caller-owned execution and diagnostics.
 * @returns Lazy generated source or CompilerError; requires CompilerService and writes no files.
 */
export const compilePetTypes = Effect.fn('example.compilePetTypes')(
  function* () {
    const compiler = yield* CompilerService
    const file = yield* compiler.createFile({ dir: '', name: 'types.ts' })
    yield* file.add('export type PetId = string;')
    return yield* file.render()
  },
)

/** Fully provided workflow; application code chooses runPromise and logger/exporter provisioning. */
export const compilePetTypesLive: Effect.Effect<string, CompilerError> =
  compilePetTypes().pipe(Effect.provide(CompilerService.layer))
