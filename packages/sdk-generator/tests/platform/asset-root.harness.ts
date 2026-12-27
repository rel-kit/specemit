/**
 * Builds a relocated generator asset root for the `AssetLocator.fromRoot`
 * specs: it copies the SDK, MCP and Scalar templates and the pinned Scalar
 * browser bundle from their workspace locations into `<root>/sdk`,
 * `<root>/mcp` and `<root>/scalar`, the layout a bundled package ships. It
 * also composes the Node generator Layers that read from such a root. The
 * caller owns the root directory and its lifetime.
 */
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import { AssetLocator } from '@specemit/sdk-generator-shared/asset-locator.service'
import { makeGeneratorLive } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorRuntime'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { makeMcpLive } from '@specemit/sdk-generator-mcp'
import { makeScalarLive } from '../../src/generator/artifact-workflows/scalar'

/**
 * Absolute path of a sibling workspace folder.
 * @param relative - Path relative to `packages/`.
 * @returns The absolute folder path.
 */
const workspacePath = (relative: string): string =>
  fileURLToPath(new URL(`../../../${relative}`, import.meta.url))

/**
 * The pinned Scalar browser bundle as resolved from the Scalar workspace.
 * @returns Absolute path of `@scalar/api-reference`'s `browser/standalone.js`.
 */
const scalarBundle = (): string =>
  createRequire(workspacePath('sdk-generator-scalar/package.json'))
    .resolve('@scalar/api-reference')
    .replace(/index\.js$/, 'browser/standalone.js')

/**
 * Copy every generator asset into a relocated root.
 * @param root - Empty directory that receives `sdk/`, `mcp/` and `scalar/`.
 * @returns A lazy copy; needs `FileSystem` and `Path`.
 */
export const copyAssetRoot = Effect.fn('test.platform.copyAssetRoot')(
  function* (root: string) {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path
    yield* fs.copy(
      workspacePath('sdk-generator-templates/src/typescript/templates'),
      path.join(root, 'sdk'),
    )
    yield* fs.copy(
      workspacePath('sdk-generator-mcp/templates/mcp'),
      path.join(root, 'mcp'),
    )
    yield* fs.copy(
      workspacePath('sdk-generator-scalar/templates/scalar'),
      path.join(root, 'scalar'),
    )
    yield* fs.makeDirectory(path.join(root, 'scalar/api-reference'))
    yield* fs.copyFile(
      scalarBundle(),
      path.join(root, 'scalar/api-reference/standalone.js'),
    )
  },
)

/**
 * The relocated locator over Node file-system and path services.
 * @param root - Asset root produced by `copyAssetRoot`.
 * @returns A Layer overriding `AssetLocator` with no remaining requirements.
 */
const rootLocator = (root: string) =>
  AssetLocator.fromRoot(root).pipe(Layer.provide(NodeGeneratorPlatform))

/**
 * Node generator Layers that read every asset from one root.
 * @param root - Asset root produced by `copyAssetRoot`.
 * @returns SDK, MCP and Scalar Layers built with the root locator in context.
 */
export const rootGenerators = (root: string) => ({
  sdk: makeGeneratorLive(NodeGeneratorPlatform).pipe(
    Layer.provide(rootLocator(root)),
  ),
  mcp: makeMcpLive(NodeGeneratorPlatform).pipe(
    Layer.provide(rootLocator(root)),
  ),
  scalar: makeScalarLive(NodeGeneratorPlatform).pipe(
    Layer.provide(rootLocator(root)),
  ),
})
