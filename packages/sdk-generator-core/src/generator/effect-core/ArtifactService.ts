import type { ArtifactServiceShape } from './ArtifactService.types'
export type { ArtifactServiceShape } from './ArtifactService.types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'

import type { GeneratedArtifactManifest } from '../generate/artifacts'
import { resolveInlineClientSourcePaths } from '../generate/client'
import { generateOutput } from '../generate/output'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import type { Templates } from '../generate/utils/handlebars'
import { ArtifactGenerationError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import { generatorSpans, withGeneratorSpan } from './GeneratorTracing'
import type { ResolvedOpenApiInput } from './OpenApiInputService'

/**
 * Load configured runtime sources and render the ordered SDK artifact manifest.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class ArtifactService extends Context.Service<
  ArtifactService,
  ArtifactServiceShape
>()('@specemit/sdk-generator/ArtifactService') {
  /**
   * Acquire filesystem and path capabilities without reading runtime sources until generation executes.
   */
  static readonly make = Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path

    /**
     * Read the optional custom request module and inline client sources in declared order.
     * @param config - Resolved generator options, including callbacks and naming behavior.
     * @returns Lazy source texts or ArtifactGenerationError for missing/unreadable runtime files; no rendered output is written.
     */
    const readRuntimeSources = Effect.fn(
      '@specemit/sdk-generator/ArtifactService.readRuntimeSources',
    )(
      function* (config: Config) {
        return yield* Effect.gen(function* () {
          const customRequestContent = config.request
            ? yield* Effect.gen(function* () {
                const requestFile = path.resolve(config.request ?? '')
                const exists = yield* fs.exists(requestFile)
                if (!exists) {
                  return yield* Effect.fail(
                    new Error(
                      `Custom request file "${requestFile}" does not exists`,
                    ),
                  )
                }
                return yield* fs.readFileString(requestFile)
              })
            : undefined

          const inlineClientSources = yield* Effect.forEach(
            resolveInlineClientSourcePaths(config.client.name, config),
            (sourcePath) =>
              fs.readFileString(sourcePath).pipe(
                Effect.map((content) => ({
                  content,
                  path: sourcePath,
                })),
              ),
          )

          return {
            customRequestContent,
            inlineClientSources,
          }
        }).pipe(
          Effect.mapError(
            (cause) =>
              new ArtifactGenerationError({
                cause,
                message: 'Unable to load runtime artifact sources.',
                reason: 'runtime-source-read-failed',
                stage: 'artifact-planning',
              }),
          ),
        )
      },
      (program) =>
        observeOperation(
          '@specemit/sdk-generator/ArtifactService.readRuntimeSources',
          program,
        ),
    )

    return {
      /**
       * Render sources, validators, documentation and metadata using the supplied isolated templates.
       * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
       * @param client - Parsed generator client whose model and operation identities are preserved.
       * @param templates - Compiled Handlebars pack isolated to its owning invocation.
       * @param config - Resolved generator options, including callbacks and naming behavior.
       * @returns A lazy ordered artifact/file-tree manifest or ArtifactGenerationError; writing belongs to ArtifactWriterService.
       */
      generate: Effect.fn('@specemit/sdk-generator/ArtifactService.generate')(
        function* (openApi, client, templates, config) {
          return yield* withGeneratorSpan(
            generatorSpans.artifactPlanning,
            Effect.gen(function* () {
              const runtimeSources = yield* readRuntimeSources(config)
              return yield* Effect.tryPromise({
                /**
                 * Run the boundary operation so the owning Effect can translate its exception or rejection.
                 * @returns A Promise resolving to `GeneratedArtifactManifest`; rejections retain the boundary's error translation.
                 */
                try: () =>
                  generateOutput(
                    openApi,
                    client,
                    templates,
                    config,
                    runtimeSources,
                  ),
                /**
                 * Translate the external failure into the owning domain’s typed error while retaining its cause.
                 * @param cause - Original failure value retained for typed recovery and diagnostics.
                 * @returns The `ArtifactGenerationError` result.
                 */
                catch: (cause) =>
                  new ArtifactGenerationError({
                    cause,
                    message:
                      cause instanceof Error
                        ? cause.message
                        : 'Unable to generate SDK artifacts.',
                    reason: 'artifact-planning-failed',
                    stage: 'artifact-planning',
                  }),
              })
            }),
          )
        },
        (program) =>
          observeOperation(
            '@specemit/sdk-generator/ArtifactService.generate',
            program,
          ),
      ),
    } satisfies ArtifactServiceShape
  }).pipe(Effect.map(ArtifactService.of))

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
