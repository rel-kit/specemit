import type { ArtifactWriterServiceShape } from './ArtifactWriterService.types'
export type { ArtifactWriterServiceShape } from './ArtifactWriterService.types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'

import type { GeneratedArtifactManifest } from '../generate/artifacts'
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import {
  ArtifactWriteError,
  hasGeneratorErrorTag,
} from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import { generatorSpans, withGeneratorSpan } from './GeneratorTracing'

/**
 * Attach the output path and failed filesystem stage to an artifact write failure.
 * @param cause - Original failure value retained for typed recovery and diagnostics.
 * @param outputPath - Destination path for emitted or verified artifacts.
 * @param reason - Typed failure or transition reason retained in the domain contract.
 * @returns An ArtifactWriteError retaining the original filesystem failure as its cause.
 */
const toWriteError = (
  cause: unknown,
  outputPath: string,
  reason: ArtifactWriteError['reason'],
): ArtifactWriteError =>
  new ArtifactWriteError({
    cause,
    message: 'Unable to write SDK artifacts.',
    outputPath,
    reason,
    stage: 'artifact-writing',
  })

/**
 * Replace the configured output directory and write artifacts in manifest order.
 * @remarks Dry runs perform no filesystem mutations. Output directories are caller-owned durable results; partial writes on failure retain the existing behavior rather than being treated as temporary scoped resources.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class ArtifactWriterService extends Context.Service<
  ArtifactWriterService,
  ArtifactWriterServiceShape
>()('@specemit/sdk-generator/ArtifactWriterService') {
  /**
   * Acquire filesystem and path capabilities without mutating output during Layer construction.
   */
  static readonly make = Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path

    /**
     * Remove the configured output directory recursively before replacing its contents.
     * @param config - Resolved generator options, including callbacks and naming behavior.
     * @returns Lazy completion, a dry-run no-op, or ArtifactWriteError when removal fails.
     */
    const cleanup = Effect.fn(
      '@specemit/sdk-generator/ArtifactWriterService.cleanup',
    )(
      (config: Config) =>
        config.dryRun
          ? Effect.void
          : fs
              .remove(config.output.path, {
                force: true,
                recursive: true,
              })
              .pipe(
                Effect.mapError((cause) =>
                  toWriteError(
                    cause,
                    config.output.path,
                    'artifact-cleanup-failed',
                  ),
                ),
              ),
      (program) =>
        observeOperation(
          '@specemit/sdk-generator/ArtifactWriterService.cleanup',
          program,
        ),
    )

    return {
      cleanup,
      /**
       * Replace output and write each artifact sequentially in manifest order.
       * @param config - Resolved generator options, including callbacks and naming behavior.
       * @param manifest - Ordered artifact paths and source contents planned by ArtifactService.
       * @returns Lazy completion, a dry-run no-op, or ArtifactWriteError at the first failed filesystem operation.
       */
      write: Effect.fn('@specemit/sdk-generator/ArtifactWriterService.write')(
        function* (config, manifest) {
          return yield* withGeneratorSpan(
            generatorSpans.artifactWriting,
            config.dryRun
              ? Effect.void
              : Effect.gen(function* () {
                  yield* cleanup(config)

                  yield* Effect.forEach(
                    manifest.artifacts,
                    (artifact) =>
                      Effect.gen(function* () {
                        const artifactPath = path.resolve(
                          config.output.path,
                          artifact.path,
                        )
                        yield* fs.makeDirectory(path.dirname(artifactPath), {
                          recursive: true,
                        })
                        yield* fs.writeFileString(
                          artifactPath,
                          artifact.content,
                        )
                      }),
                    { concurrency: 1, discard: true },
                  )
                }).pipe(
                  Effect.mapError((cause) =>
                    hasGeneratorErrorTag(cause, 'ArtifactWriteError')
                      ? cause
                      : toWriteError(
                          cause,
                          config.output.path,
                          'artifact-write-failed',
                        ),
                  ),
                ),
          )
        },
        (program) =>
          observeOperation(
            '@specemit/sdk-generator/ArtifactWriterService.write',
            program,
          ),
      ),
    } satisfies ArtifactWriterServiceShape
  }).pipe(Effect.map(ArtifactWriterService.of))

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
