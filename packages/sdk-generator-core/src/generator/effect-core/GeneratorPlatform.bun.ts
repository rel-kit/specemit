/**
 * Supplies the Bun platform services that generation has always used by
 * default. `GeneratorLive`, `VerificationLive`, `McpLive` and the Scalar
 * composition build on this value, so existing consumers keep the same
 * runtime. The spawner reuses the same file-system and path Layers.
 */
import type { GeneratorPlatform } from './GeneratorPlatform.types'
export type {
  GeneratorPlatform,
  GeneratorPlatformServices,
} from './GeneratorPlatform.types'
import * as BunChildProcessSpawner from '@effect/platform-bun/BunChildProcessSpawner'
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import * as BunPath from '@effect/platform-bun/BunPath'
import * as Layer from 'effect/Layer'

/** Bun file-system and path services shared by every capability below. */
const BunFileSystemPath = Layer.mergeAll(BunFileSystem.layer, BunPath.layer)

/**
 * Default generator platform: Bun file system, path and child-process spawner.
 * Reuse this one value so Layer memoization shares it within a build.
 */
export const BunGeneratorPlatform: GeneratorPlatform = Layer.mergeAll(
  BunFileSystemPath,
  BunChildProcessSpawner.layer.pipe(Layer.provide(BunFileSystemPath)),
)
