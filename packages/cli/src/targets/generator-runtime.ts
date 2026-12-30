/**
 * Binds the generator packages to the platform the CLI is running on. The
 * file-system, path and process services the run already has become the
 * `GeneratorPlatform` the SDK, Scalar and MCP Layers take, so Node and Bun
 * use the same composition. When the built bundle ships `assets/` beside it
 * (`tsup` copies the templates there) every template lookup goes through
 * `AssetLocator.fromRoot`; from source, where that folder does not exist, the
 * generators keep their default lookups. Without `--verify` the verifier
 * accepts every file, so no compiler package is resolved; the SDK's verifier
 * also links `zod`, which the generated SDK imports.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Option from 'effect/Option'
import * as Path from 'effect/Path'
import * as References from 'effect/References'
import { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import { fileURLToPath } from 'node:url'
import {
  makeGeneratorLive,
  type GeneratorPlatform,
} from '@specemit/sdk-generator-core'
import { setCompatibilityLogging } from '@specemit/sdk-generator-core/generator/compiler/compiler.compatibility'
import { makeVerificationLive } from '@specemit/sdk-generator-core/generator/artifact-workflows/verification'
import { GeneratorPolicies } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPolicies'
import { OutputProcessorService } from '@specemit/sdk-generator-core/generator/effect-core/OutputProcessorService'
import {
  makeMcpLive,
  McpAssetsService,
  McpGenerationService,
} from '@specemit/sdk-generator-mcp'
import {
  ScalarAssetsService,
  ScalarGenerationService,
} from '@specemit/sdk-generator-scalar'
import { makeScalarLive } from '@specemit/sdk-generator/generator/artifact-workflows/scalar'
import { AssetLocator } from '@specemit/sdk-generator-shared/asset-locator.service'
import { resolveDependencyRoot } from '@specemit/sdk-generator-shared/dependencies.node'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import type { GeneratorRuntimeShape } from './generator-runtime.types'
export type * from './generator-runtime.types'

/** Folder `tsup` copies the generator assets to, next to the built bundle. */
const bundledAssets = fileURLToPath(new URL('./assets', import.meta.url))

/**
 * Packages the generated SDK imports, linked into the verification project.
 * @returns Package folders by name; throws when `zod` is not installed, which the verifier reports as unavailable.
 */
const sdkDependencies = () => ({
  zod: resolveDependencyRoot('zod', import.meta.url),
})

/** A verifier that accepts every file: the default when `--verify` is off. */
const acceptingVerification = Layer.succeed(VerificationService, {
  verify: () => Effect.void,
})

/** Hands the running fiber's log level and output stream to the synchronous compiler steps. */
const alignLogging = Effect.gen(function* () {
  setCompatibilityLogging({
    minimumLogLevel: yield* References.MinimumLogLevel,
    logToStderr: yield* References.LogToStderr,
  })
})

/**
 * Where relocated assets live, if this process is the built bundle.
 * @returns The assets folder, or none when running from source.
 */
const findAssetRoot = Effect.fn('GeneratorRuntime.findAssetRoot')(function* () {
  const fs = yield* FileSystem.FileSystem
  const found = yield* fs
    .exists(bundledAssets)
    .pipe(Effect.orElseSucceed(() => false))
  return found ? Option.some(bundledAssets) : Option.none<string>()
})

/**
 * Build the generator Layers over the running platform.
 * @returns The Layers; needs `FileSystem`, `Path` and `ChildProcessSpawner`.
 */
const make = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const spawner = yield* ChildProcessSpawner
  const platform: GeneratorPlatform = Layer.mergeAll(
    Layer.succeed(FileSystem.FileSystem, fs),
    Layer.succeed(Path.Path, path),
    Layer.succeed(ChildProcessSpawner, spawner),
  )
  const root = yield* findAssetRoot()
  // The locator is captured when a generator Layer is built, so it wraps each Layer.
  const relocated = <A, E>(layer: Layer.Layer<A, E>): Layer.Layer<A, E> =>
    Option.match(root, {
      onNone: () => layer,
      onSome: (dir) =>
        layer.pipe(
          Layer.provide(
            AssetLocator.fromRoot(dir).pipe(Layer.provide(platform)),
          ),
        ),
    })
  const scalarFast = ScalarGenerationService.layer.pipe(
    Layer.provide(
      Layer.merge(ScalarAssetsService.layer, acceptingVerification),
    ),
  )
  const mcpFast = McpGenerationService.layer.pipe(
    Layer.provide(
      Layer.mergeAll(
        McpAssetsService.layer,
        acceptingVerification,
        makeGeneratorLive(platform),
      ),
    ),
  )
  return {
    alignLogging,
    sdk: relocated(makeGeneratorLive(platform)),
    formatter: OutputProcessorService.layer.pipe(
      Layer.provide(Layer.merge(platform, GeneratorPolicies.layer)),
    ),
    verification: makeVerificationLive(sdkDependencies, platform),
    scalar: (verify) =>
      relocated(verify ? makeScalarLive(platform) : scalarFast),
    mcp: (verify) => relocated(verify ? makeMcpLive(platform) : mcpFast),
  } satisfies GeneratorRuntimeShape
})

/** The generator Layers bound to this run's platform; see `GeneratorRuntimeShape`. */
export class GeneratorRuntime extends Context.Service<
  GeneratorRuntime,
  GeneratorRuntimeShape
>()('specemit/cli/targets/GeneratorRuntime', { make }) {
  /** Live Layer; needs the platform's `FileSystem`, `Path` and `ChildProcessSpawner`. */
  static readonly layer = Layer.effect(this, this.make)
}
