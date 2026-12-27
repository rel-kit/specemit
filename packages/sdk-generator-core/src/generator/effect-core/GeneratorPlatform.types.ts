/**
 * Names the runtime capabilities that SDK, MCP and Scalar generation read from
 * the host: file system, path handling and child processes. Generator Layers
 * take a `GeneratorPlatform` so the same composition runs on Bun or Node; the
 * Bun and Node values live in `GeneratorPlatform.bun.ts` and
 * `GeneratorPlatform.node.ts`.
 */
import type * as FileSystem from 'effect/FileSystem'
import type * as Layer from 'effect/Layer'
import type * as Path from 'effect/Path'
import type { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'

/**
 * Services a generator platform Layer supplies: template and output file
 * access, path joining, and the compiler/formatter process spawner.
 */
export type GeneratorPlatformServices =
  | FileSystem.FileSystem
  | Path.Path
  | ChildProcessSpawner

/**
 * A complete, dependency-free platform Layer accepted by `makeGeneratorLive`,
 * `makeVerificationLive`, `makeMcpLive` and `makeScalarLive`.
 */
export type GeneratorPlatform = Layer.Layer<GeneratorPlatformServices>
