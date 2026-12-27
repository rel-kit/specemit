/**
 * Proves generation works from a relocated asset root: templates and the
 * Scalar bundle are copied into a scoped temporary folder outside the
 * workspace packages, and SDK, MCP and Scalar output read through
 * `AssetLocator.fromRoot` on Node services is byte-identical to the default
 * lookups on the Bun defaults. The folder is removed when the scope closes.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Path from 'effect/Path'
import { GeneratorLive } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorRuntime'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { generateMcp, McpGenerationService } from '@specemit/sdk-generator-mcp'
import { ScalarGenerationService } from '@specemit/sdk-generator-scalar'
import { generateScalarReference } from '../../src/generator/artifact-workflows/scalar'
import { positiveParityEntries } from '../../test/parity/parityEntries'
import { copyAssetRoot, rootGenerators } from './asset-root.harness'
import {
  generateSdk,
  loadCanonical,
  readTree,
  toEntries,
} from './platform-harness'

/** The approved petstore v3 fetch entry. */
const petstore = positiveParityEntries.find((entry) => entry.id === 'v3-fetch')!

describe('generation from a relocated asset root', () => {
  it.live(
    'produces byte-identical SDK, MCP and Scalar output from a copied root',
    () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem
        const path = yield* Path.Path
        const work = yield* fs.makeTempDirectoryScoped({
          prefix: 'specemit-asset-root-',
        })
        const root = path.join(work, 'assets')
        yield* copyAssetRoot(root)
        const generators = rootGenerators(root)

        yield* generateSdk(
          petstore.userConfig,
          petstore.fixture,
          path.join(work, 'relocated'),
          generators.sdk,
        )
        yield* generateSdk(
          petstore.userConfig,
          petstore.fixture,
          path.join(work, 'default'),
          GeneratorLive,
        )
        const relocatedSdk = yield* readTree(path.join(work, 'relocated'))
        expect(relocatedSdk.length).toBeGreaterThan(10)
        expect(relocatedSdk).toEqual(
          yield* readTree(path.join(work, 'default')),
        )

        const canonical = yield* loadCanonical(petstore.fixture)
        const relocatedMcp = yield* Effect.gen(function* () {
          const mcp = yield* McpGenerationService
          return yield* mcp.generate(canonical)
        }).pipe(Effect.provide(generators.mcp))
        expect(toEntries(relocatedMcp.files)).toEqual(
          toEntries((yield* generateMcp(canonical)).files),
        )

        const relocatedScalar = yield* Effect.gen(function* () {
          const scalar = yield* ScalarGenerationService
          return yield* scalar.generate(canonical)
        }).pipe(Effect.provide(generators.scalar))
        expect(toEntries(relocatedScalar.files)).toEqual(
          toEntries((yield* generateScalarReference(canonical)).files),
        )
      }).pipe(Effect.scoped, Effect.provide(NodeGeneratorPlatform)),
    180_000,
  )
})
