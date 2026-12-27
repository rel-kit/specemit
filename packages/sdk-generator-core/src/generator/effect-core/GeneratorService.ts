import type { GeneratorServiceShape } from './GeneratorService.types'
export type { GeneratorServiceShape } from './GeneratorService.types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Semaphore from 'effect/Semaphore'

import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import { ArtifactService } from './ArtifactService'
import { ArtifactWriterService } from './ArtifactWriterService'
import { ClientParserService } from './ClientParserService'
import { type GeneratorError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import { GeneratorPolicies } from './GeneratorPolicies'
import {
  generatorSpans,
  logGeneratorDebug,
  logGeneratorInfo,
  logGeneratorWarning,
  withGeneratorSpan,
} from './GeneratorTracing'
import { GenerationIssueService } from './GenerationIssueService'
import { OpenApiInputService } from './OpenApiInputService'
import { OutputProcessorService } from './OutputProcessorService'
import { TemplatePackService } from './TemplatePackService'

/**
 * Announce the selected client after output is written and processed.
 * @param client - Resolved client target used to select the completion message.
 * @returns A lazy `Effect.Effect<void, never, never>`; execution and interruption belong to the caller's runtime.
 */
const logClientMessage = (
  client: Config['client'],
): Effect.Effect<void, never, never> => {
  switch (client.name) {
    case 'angular':
      return logGeneratorInfo('Creating Angular client')
    case 'axios':
      return logGeneratorInfo('Creating Axios client')
    case 'fetch':
      return logGeneratorInfo('Creating Fetch client')
    case 'node':
      return logGeneratorInfo('Creating Node.js client')
    case 'xhr':
      return logGeneratorInfo('Creating XHR client')
  }
}

/**
 * Remove URL credentials, query parameters and fragments before attributing generation input.
 * @param input - Source filename, URL or inline OpenAPI object.
 * @returns A credential-free URL, the original local path, or `inline-openapi` for object inputs.
 */
const safeInputIdentity = (input: Config['input']): string => {
  if (typeof input !== 'string') {
    return 'inline-openapi'
  }

  try {
    const url = new URL(input)
    url.username = ''
    url.password = ''
    url.search = ''
    url.hash = ''
    return url.toString()
  } catch {
    return input
  }
}

/**
 * Attach bounded generation settings and a sanitized input identity to the current operation.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param stage - Bounded workflow stage used for diagnostics and timing.
 * @returns Structured stage attributes containing target, language, output path and sanitized source identity.
 */
const configAnnotations = (
  config: Config,
  stage: string,
): Record<string, unknown> => ({
  'sdk.client': config.client.name,
  'sdk.dryRun': config.dryRun,
  'sdk.input.identity': safeInputIdentity(config.input),
  'sdk.output.language': config.outputLanguage,
  'sdk.output.path': config.output.path,
  'sdk.stage': stage,
})

/**
 * Collect nonempty source operation identifiers in service and operation order.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @returns Nonempty operation IDs without sorting or deduplication.
 */
const operationIds = (client: Client): readonly string[] =>
  client.services
    .flatMap((service) => service.operations)
    .map((operation) => operation.id)
    .filter((id): id is string => !!id)

/**
 * Emit debug context and the positional-options deprecation warning under the caller logger.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns A lazy `Effect.Effect<void, never, never>`; execution and interruption belong to the caller's runtime.
 */
const logConfigDiagnostics = (config: Config) =>
  Effect.gen(function* () {
    if (config.debug) {
      yield* logGeneratorDebug('SDK generator debug mode enabled.', {
        ...configAnnotations(config, 'configuration'),
      })
    }

    if (!config.useOptions) {
      yield* logGeneratorWarning(
        'Deprecation warning: useOptions set to false.',
        {
          ...configAnnotations(config, 'configuration'),
        },
      )
    }
  })

/**
 * Coordinate parsing, validation, isolated templates, artifact writing and output processing.
 * @remarks Dependencies and the shared concurrency semaphore are acquired once per Layer. Each call retains its own client, configuration and artifact state.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class GeneratorService extends Context.Service<
  GeneratorService,
  GeneratorServiceShape
>()('@specemit/sdk-generator/GeneratorService') {
  /**
   * Acquire this domain’s dependencies and allocate its Layer-owned state and caches.
   */
  static readonly make = Effect.gen(function* () {
    const policies = yield* GeneratorPolicies
    // One bound is shared by every call made through this invocation's Layer.
    const permits = yield* Semaphore.make(policies.runConcurrency)
    const inputs = yield* OpenApiInputService
    const parser = yield* ClientParserService
    const issues = yield* GenerationIssueService
    const templates = yield* TemplatePackService
    const artifacts = yield* ArtifactService
    const artifactWriter = yield* ArtifactWriterService
    const outputProcessors = yield* OutputProcessorService

    /**
     * Generate one resolved configuration and retain its parsed models, issues and emitted artifacts.
     * @param config - Resolved generator options, including callbacks and naming behavior.
     * @returns A lazy client result or the owning stage's GeneratorError; execution and interruption belong to the caller's runtime.
     * @remarks Dry runs plan artifacts without writing or invoking output processors. Blocking issues stop generation; cleanup is attempted before the issue failure is returned.
     */
    const generateOne = Effect.fn(
      '@specemit/sdk-generator/GeneratorService.generateOne',
    )(
      function* (config: Config): Effect.fn.Return<Client, GeneratorError> {
        return yield* withGeneratorSpan(
          generatorSpans.run,
          Effect.gen(function* () {
            yield* logConfigDiagnostics(config)
            const openApi = yield* inputs.resolve(config.input)
            const client = yield* parser.parseClient(openApi, config)
            yield* Effect.annotateCurrentSpan({
              ...configAnnotations(config, 'parse'),
              'sdk.operation.ids': operationIds(client),
            })

            yield* issues.failOnBlockingIssues(client, config).pipe(
              Effect.tap(() =>
                Effect.annotateCurrentSpan({
                  'sdk.issue.count': client.issues?.length ?? 0,
                  'sdk.stage': 'blocking-issues',
                }),
              ),
              Effect.tapError(() =>
                artifactWriter.cleanup(config).pipe(Effect.ignore),
              ),
            )

            const registeredTemplates = yield* templates.register({
              serviceNamePattern: config.services.name,
            })

            const artifactManifest = yield* artifacts.generate(
              openApi,
              client,
              registeredTemplates,
              config,
            )
            client.generatedArtifacts = artifactManifest.artifacts
            client.generatedFileTree = artifactManifest.fileTree
            yield* Effect.annotateCurrentSpan({
              'sdk.artifact.count': artifactManifest.artifacts.length,
              'sdk.issue.count': client.issues?.length ?? 0,
              'sdk.stage': 'artifact-planning',
            })
            yield* artifactWriter.write(config, artifactManifest)

            if (!config.dryRun) {
              yield* logClientMessage(config.client)
              yield* outputProcessors.process(config)
            }

            yield* logGeneratorInfo('Done! Your client is located in:', {
              ...configAnnotations(config, 'complete'),
            })

            return client
          }),
          configAnnotations(config, 'run'),
        )
      },
      (program) =>
        observeOperation(
          '@specemit/sdk-generator/GeneratorService.generateOne',
          permits.withPermit(program),
          'Info',
          (client) => ({
            models: client.models.length,
            operations: client.services.reduce(
              (count, service) => count + service.operations.length,
              0,
            ),
            files: client.generatedArtifacts?.length ?? 0,
            outputBytes:
              client.generatedArtifacts?.reduce(
                (bytes, artifact) =>
                  bytes + new TextEncoder().encode(artifact.content).byteLength,
                0,
              ) ?? 0,
          }),
        ),
    )

    return {
      /**
       * Generate configurations using the Layer's shared concurrency bound.
       * @param configs - Configurations in caller order; returned client order matches this sequence.
       * @returns Lazy client results in input order, or the first stage failure; traversal interrupts unfinished siblings and awaits their finalizers.
       */
      generateMany: Effect.fn(
        '@specemit/sdk-generator/GeneratorService.generateMany',
      )(
        (configs: readonly Config[]) =>
          Effect.forEach(configs, generateOne, {
            concurrency: policies.runConcurrency,
          }),
        (program) =>
          observeOperation(
            '@specemit/sdk-generator/GeneratorService.generateMany',
            program,
          ),
      ),
      generateOne,
    } satisfies GeneratorServiceShape
  }).pipe(Effect.map(GeneratorService.of))

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
