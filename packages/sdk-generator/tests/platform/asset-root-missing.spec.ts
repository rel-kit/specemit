/**
 * Proves a relocated asset root is the only source consulted and that a
 * missing asset is reported: after one file is removed from the copied root,
 * SDK, MCP and Scalar generation fail with their stable expected-failure
 * contracts, each naming the missing `family/path`. Removing an SDK template
 * also fails MCP generation, showing the embedded SDK reads the same root.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Path from 'effect/Path'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { McpGenerationService } from '@specemit/sdk-generator-mcp'
import { ScalarGenerationService } from '@specemit/sdk-generator-scalar'
import { positiveParityEntries } from '../../test/parity/parityEntries'
import { copyAssetRoot, rootGenerators } from './asset-root.harness'
import { generateSdk, loadCanonical } from './platform-harness'

/** The approved petstore v3 fetch entry. */
const petstore = positiveParityEntries.find((entry) => entry.id === 'v3-fetch')!

/**
 * Copy the asset root into a scoped folder, then delete one asset from it.
 * @param removed - Path of the asset to delete, relative to the root.
 * @returns The root path and its scratch folder; both disappear with the scope.
 */
const rootWithout = Effect.fn('test.platform.rootWithout')(function* (
  removed: string,
) {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const work = yield* fs.makeTempDirectoryScoped({
    prefix: 'specemit-asset-missing-',
  })
  const root = path.join(work, 'assets')
  yield* copyAssetRoot(root)
  yield* fs.remove(path.join(root, removed))
  return { root, work }
})

/**
 * Run MCP generation for petstore v3 against a root.
 * @param root - Relocated asset root.
 * @returns The typed failure of the run, flipped into success for assertions.
 */
const mcpFailure = (root: string) =>
  Effect.gen(function* () {
    const canonical = yield* loadCanonical(petstore.fixture)
    const mcp = yield* McpGenerationService
    return yield* mcp.generate(canonical)
  }).pipe(Effect.provide(rootGenerators(root).mcp), Effect.flip)

describe('missing assets in a relocated root', () => {
  it.live(
    'MCP fails with ASSET_MISSING naming the template',
    () =>
      Effect.gen(function* () {
        const { root } = yield* rootWithout('mcp/http.ts.hbs')
        const error = yield* mcpFailure(root)
        expect(error._tag).toBe('ArtifactWorkflowError')
        expect('code' in error && error.code).toBe('ASSET_MISSING')
        expect(error.message).toContain('"mcp/http.ts.hbs"')
      }).pipe(Effect.scoped, Effect.provide(NodeGeneratorPlatform)),
    60_000,
  )

  it.live(
    'Scalar fails with ASSET_MISSING naming the bundle',
    () =>
      Effect.gen(function* () {
        const { root } = yield* rootWithout(
          'scalar/api-reference/standalone.js',
        )
        const canonical = yield* loadCanonical(petstore.fixture)
        const error = yield* Effect.gen(function* () {
          const scalar = yield* ScalarGenerationService
          return yield* scalar.generate(canonical)
        }).pipe(Effect.provide(rootGenerators(root).scalar), Effect.flip)
        expect(error._tag).toBe('ArtifactWorkflowError')
        expect('code' in error && error.code).toBe('ASSET_MISSING')
        expect(error.message).toContain('"scalar/api-reference/standalone.js"')
      }).pipe(Effect.scoped, Effect.provide(NodeGeneratorPlatform)),
    60_000,
  )

  it.live(
    'SDK and the MCP embedded SDK fail naming the SDK template',
    () =>
      Effect.gen(function* () {
        const { root, work } = yield* rootWithout('sdk/client.hbs')
        const path = yield* Path.Path
        const sdkError = yield* generateSdk(
          petstore.userConfig,
          petstore.fixture,
          path.join(work, 'sdk'),
          rootGenerators(root).sdk,
        ).pipe(Effect.flip)
        expect(sdkError.message).toContain('"sdk/client.hbs"')
        const mcpError = yield* mcpFailure(root)
        expect(mcpError._tag).toBe('ArtifactWorkflowError')
        expect(mcpError.message).toContain('"sdk/client.hbs"')
      }).pipe(Effect.scoped, Effect.provide(NodeGeneratorPlatform)),
    60_000,
  )
})
