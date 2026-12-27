/**
 * Supplies Node platform services for generation, so a caller running under
 * Node (for example the `specemit` CLI) can pass this value to
 * `makeGeneratorLive`, `makeVerificationLive`, `makeMcpLive` or
 * `makeScalarLive`. It mirrors `BunGeneratorPlatform`: the spawner reuses the
 * same file-system and path Layers. Importing this module has no side effects.
 */
import type { GeneratorPlatform } from './GeneratorPlatform.types'
import * as NodeChildProcessSpawner from '@effect/platform-node/NodeChildProcessSpawner'
import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem'
import * as NodePath from '@effect/platform-node/NodePath'
import * as Layer from 'effect/Layer'

/** Node file-system and path services shared by every capability below. */
const NodeFileSystemPath = Layer.mergeAll(NodeFileSystem.layer, NodePath.layer)

/**
 * Node generator platform: Node file system, path and child-process spawner.
 * Reuse this one value so Layer memoization shares it within a build.
 */
export const NodeGeneratorPlatform: GeneratorPlatform = Layer.mergeAll(
  NodeFileSystemPath,
  NodeChildProcessSpawner.layer.pipe(Layer.provide(NodeFileSystemPath)),
)
