/**
 * Composes the SDK generator service graph and exposes the program that runs
 * it. `makeGeneratorLive(platform)` builds the graph over caller-supplied
 * file-system, path and process services; `GeneratorLive` is that graph over
 * the Bun platform and remains the default for existing consumers.
 * `withCallerOrDefaultGenerator` lets entry points use a `GeneratorService`
 * the caller provided (for example over Node) and fall back to `GeneratorLive`.
 * Each Layer build owns its template and artifact caches for one invocation
 * scope.
 */
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Option from 'effect/Option'

import { ArtifactService } from './ArtifactService'
import { ArtifactWriterService } from './ArtifactWriterService'
import { ClientParserService } from './ClientParserService'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import { type GeneratorError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'
import { GeneratorPolicies } from './GeneratorPolicies'
import { GeneratorService } from './GeneratorService'
import { GenerationIssueService } from './GenerationIssueService'
import { OpenApiInputService } from './OpenApiInputService'
import { OutputProcessorService } from './OutputProcessorService'
import { TemplatePackService } from './TemplatePackService'
import { BunGeneratorPlatform } from './GeneratorPlatform.bun'
import type { GeneratorPlatform } from './GeneratorPlatform.types'

/**
 * Generator service dependencies used by SDK generation.
 */
const GeneratorServiceDependencies = Layer.mergeAll(
  ArtifactService.layer,
  ArtifactWriterService.layer,
  ClientParserService.layer,
  GenerationIssueService.layer,
  OpenApiInputService.layer,
  OutputProcessorService.layer,
  TemplatePackService.layer,
)

/**
 * Compose the generator live dependencies over a caller-selected platform.
 * @param platform - File-system, path and child-process services, for example `BunGeneratorPlatform` or `NodeGeneratorPlatform`.
 * @returns A Layer providing `GeneratorService`; each build allocates its own template and artifact caches, and the caller's scope owns them.
 * @remarks Template lookups go through `AssetLocator`; provide `AssetLocator.fromRoot(...)` around this Layer to read relocated templates.
 */
export const makeGeneratorLive = (platform: GeneratorPlatform) =>
  GeneratorService.layer.pipe(
    Layer.provide(GeneratorServiceDependencies),
    Layer.provide(Layer.mergeAll(platform, GeneratorPolicies.layer)),
  )

/**
 * Compose the generator live dependencies within the owning invocation scope, on the Bun platform.
 */
export const GeneratorLive = makeGeneratorLive(BunGeneratorPlatform)

/**
 * Run SDK generation with the caller's `GeneratorService`, or the default Bun `GeneratorLive` when none is provided.
 * @typeParam A - Generated value.
 * @typeParam E - Generation failures, retained unchanged.
 * @param program - SDK generation needing only `GeneratorService`.
 * @returns The same program with its generator supplied and no remaining requirement; building the default Layer can add its configuration failure. Absence of a caller generator is the pre-existing default, not an error.
 */
export const withCallerOrDefaultGenerator = <A, E>(
  program: Effect.Effect<A, E, GeneratorService>,
) =>
  Effect.serviceOption(GeneratorService).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => program.pipe(Effect.provide(GeneratorLive)),
        onSome: (generator) =>
          program.pipe(Effect.provideService(GeneratorService, generator)),
      }),
    ),
  )

/**
 * Build client program while retaining the SDK generation conventions.
 * @param configs - Configurations in caller order; returned client order matches this sequence.
 * @returns A lazy `Effect.Effect<readonly Client[], GeneratorError, GeneratorService>`; execution and interruption belong to the caller's runtime.
 */
export const createClientProgram = (
  configs: readonly Config[],
): Effect.Effect<readonly Client[], GeneratorError, GeneratorService> =>
  Effect.gen(function* () {
    const generator = yield* GeneratorService
    return yield* generator.generateMany(configs)
  })
