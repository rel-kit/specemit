import type {
  OutputProcessor,
  OutputProcessorServiceShape,
} from './OutputProcessorService.types'
export type {
  OutputProcessor,
  OutputProcessorServiceShape,
} from './OutputProcessorService.types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import * as Context from 'effect/Context'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as ChildProcess from 'effect/process/ChildProcess'
import { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'

import type { Config } from '@specemit/sdk-generator-shared/types/config'
import { OutputProcessorError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import { GeneratorPolicies } from './GeneratorPolicies'
import {
  generatorSpans,
  logGeneratorInfo,
  withGeneratorSpan,
} from './GeneratorTracing'

/**
 * Formatters used by SDK generation.
 */
const formatters: Record<
  Extract<Config['output']['format'], string>,
  OutputProcessor
> = {
  biome: {
    /**
     * Args for SDK generation.
     * @param path - Logical path resolved under this operation’s existing path rules.
     * @returns The `string[]` result.
     */
    args: (path) => ['format', '--write', path],
    command: 'biome',
    name: 'Biome (Format)',
  },
  prettier: {
    /**
     * Args for SDK generation.
     * @param path - Logical path resolved under this operation’s existing path rules.
     * @returns The `string[]` result.
     */
    args: (path) => [
      '--ignore-unknown',
      path,
      '--write',
      '--ignore-path',
      './.prettierignore',
    ],
    command: 'prettier',
    name: 'Prettier',
  },
}

/**
 * Linters used by SDK generation.
 */
const linters: Record<
  Extract<Config['output']['lint'], string>,
  OutputProcessor
> = {
  biome: {
    /**
     * Args for SDK generation.
     * @param path - Logical path resolved under this operation’s existing path rules.
     * @returns The `string[]` result.
     */
    args: (path) => ['lint', '--apply', path],
    command: 'biome',
    name: 'Biome (Lint)',
  },
  eslint: {
    /**
     * Args for SDK generation.
     * @param path - Logical path resolved under this operation’s existing path rules.
     * @returns The `string[]` result.
     */
    args: (path) => [path, '--fix'],
    command: 'eslint',
    name: 'ESLint',
  },
}

/**
 * Run one configured formatter/linter and translate spawn or nonzero-exit failures.
 * @param spawner - Injected process capability owned by the enclosing scope.
 * @param processor - Selected formatter or linter process configuration.
 * @param outputPath - Destination path for emitted or verified artifacts.
 * @returns Lazy completion or OutputProcessorError; the injected spawner finalizes owned child processes on interruption.
 */
const runProcessor = (
  spawner: ChildProcessSpawner['Service'],
  processor: OutputProcessor,
  outputPath: string,
): Effect.Effect<void, OutputProcessorError> =>
  Effect.gen(function* () {
    yield* logGeneratorInfo(`Running ${processor.name}`, {
      command: processor.command,
      outputPath,
    })

    const exitCode = yield* spawner
      .exitCode(
        ChildProcess.make(processor.command, processor.args(outputPath)),
      )
      .pipe(
        Effect.mapError(
          (cause) =>
            new OutputProcessorError({
              cause,
              command: processor.command,
              message: `${processor.name} failed.`,
              reason: 'output-processor-spawn-failed',
              stage: 'output-processing',
            }),
        ),
      )

    // The old pipeline ignored formatter/linter failures. The Effect runtime
    // makes those failures explicit so callers can surface deterministic issues.
    if (Number(exitCode) !== 0) {
      return yield* Effect.fail(
        new OutputProcessorError({
          cause: {
            exitCode: Number(exitCode),
            reason: 'non-zero-exit',
          },
          command: processor.command,
          message: `${processor.name} failed.`,
          reason: 'output-processor-exit-failed',
          stage: 'output-processing',
        }),
      )
    }
  })

/**
 * Run the selected formatter before the linter under one output-processing deadline.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class OutputProcessorService extends Context.Service<
  OutputProcessorService,
  OutputProcessorServiceShape
>()('@specemit/sdk-generator/OutputProcessorService') {
  /**
   * Acquire process and deadline-policy capabilities without starting processors during Layer construction.
   */
  static readonly make = Effect.gen(function* () {
    const policies = yield* GeneratorPolicies
    const spawner = yield* ChildProcessSpawner

    return {
      /**
       * Apply enabled output processors sequentially after artifact writing.
       * @param config - Resolved generator options, including callbacks and naming behavior.
       * @returns Lazy completion when enabled processors succeed, or OutputProcessorError for spawn, exit or deadline failures; a formatter failure prevents linting.
       */
      process: Effect.fn(
        '@specemit/sdk-generator/OutputProcessorService.process',
      )(
        function* (config) {
          return yield* withGeneratorSpan(
            generatorSpans.outputProcessing,
            Effect.gen(function* () {
              if (config.output.format) {
                yield* runProcessor(
                  spawner,
                  formatters[config.output.format],
                  config.output.path,
                )
              }

              if (config.output.lint) {
                yield* runProcessor(
                  spawner,
                  linters[config.output.lint],
                  config.output.path,
                )
              }
            }).pipe(
              Effect.timeoutOrElse({
                duration: policies.outputProcessorTimeout,
                /**
                 * Produce the domain failure associated with an elapsed operation deadline.
                 * @returns A lazy `Effect.Effect<never, OutputProcessorError, never>`; execution and interruption belong to the caller's runtime.
                 */
                orElse: () =>
                  Effect.fail(
                    new OutputProcessorError({
                      cause: new Error('Output processing timed out.'),
                      command: 'output-processors',
                      message: 'Output processing timed out.',
                      reason: 'output-processor-timeout',
                      stage: 'output-processing',
                    }),
                  ),
              }),
            ),
          )
        },
        (program) =>
          observeOperation(
            '@specemit/sdk-generator/OutputProcessorService.process',
            program,
          ),
      ),
    } satisfies OutputProcessorServiceShape
  }).pipe(Effect.map(OutputProcessorService.of))

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
