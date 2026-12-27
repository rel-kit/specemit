/**
 * Shared harness for the platform specs: fixture loading, SDK generation over
 * a chosen `GeneratorService` Layer, and reduction of generated files or disk
 * trees to sorted path/SHA-256 lists so Node and Bun runs (or default and
 * relocated asset roots) can be compared byte for byte. Disk reads go through
 * the `FileSystem` and `Path` services the caller provides; every helper is
 * lazy and owns no resources.
 */
import type { TargetOutcome, TreeEntry } from './platform-harness.types'
export type { TargetOutcome, TreeEntry } from './platform-harness.types'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import {
  ConfigurationService,
  initConfigsEffect,
} from '@specemit/sdk-generator-config'
import { createClientProgram } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorRuntime'
import type { GeneratorService } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorService'
import { canonicalizeSpecification } from '../../src/generator/artifact-workflows/specification'
import type { UserConfig } from '../../src/types/config'

/**
 * Absolute path of a fixture under `packages/sdk-generator/fixtures`.
 * @param name - Fixture file name, for example `petstore-v3.json`.
 * @returns The absolute fixture path.
 */
export const fixturePath = (name: string): string =>
  fileURLToPath(new URL(`../../fixtures/${name}`, import.meta.url))

/**
 * Hex SHA-256 of exact bytes or UTF-8 text.
 * @param content - File content.
 * @returns Lower-case hex digest.
 */
const sha256 = (content: string | Uint8Array): string =>
  createHash('sha256').update(content).digest('hex')

/**
 * Reduce in-memory files to a sorted path/hash list.
 * @param files - Generated files with relative paths and exact contents.
 * @returns Entries sorted by path.
 */
export const toEntries = (
  files: ReadonlyArray<{ readonly path: string; readonly content: string }>,
): TreeEntry[] =>
  files
    .map((file) => ({ path: file.path, sha256: sha256(file.content) }))
    .sort((left, right) => left.path.localeCompare(right.path))

/**
 * Read every regular file beneath a directory as a sorted path/hash list.
 * @param root - Directory to walk.
 * @returns A lazy sorted list; needs `FileSystem` and `Path`.
 */
export const readTree = Effect.fn('test.platform.readTree')(function* (
  root: string,
) {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const names = yield* fs.readDirectory(root, { recursive: true })
  const files = yield* Effect.filter(names, (name) =>
    fs
      .stat(path.join(root, name))
      .pipe(Effect.map((info) => info.type === 'File')),
  )
  const entries = yield* Effect.forEach(files, (name) =>
    fs.readFile(path.join(root, name)).pipe(
      Effect.map((bytes) => ({
        path: name.split(path.sep).join('/'),
        sha256: sha256(bytes),
      })),
    ),
  )
  return entries.sort((left, right) => left.path.localeCompare(right.path))
})

/**
 * Turn a target run into a comparable outcome, keeping a typed failure as data.
 * @typeParam E - The target's typed failures.
 * @typeParam R - Services the target needs.
 * @param program - Lazy target run yielding its files.
 * @returns The sorted files, or the failure's tag and code; defects and interruption still propagate.
 */
export const outcomeOf = <E extends object, R>(
  program: Effect.Effect<
    ReadonlyArray<{ readonly path: string; readonly content: string }>,
    E,
    R
  >,
): Effect.Effect<TargetOutcome, never, R> =>
  program.pipe(
    Effect.map((files) => ({
      kind: 'files' as const,
      files: toEntries(files),
    })),
    Effect.catch((error) =>
      Effect.succeed({
        kind: 'failure' as const,
        error: `${'_tag' in error ? String(error._tag) : error.constructor.name}:${'code' in error ? String(error.code) : ''}`,
      }),
    ),
  )

/**
 * Generate one SDK from a fixture into an output folder with config discovery disabled.
 * @param config - Client options of one parity entry.
 * @param fixture - Fixture file name.
 * @param outputPath - Folder the writer replaces with the generated tree.
 * @param generator - The `GeneratorService` Layer under test (platform and asset location).
 * @returns The generated clients; formatting and linting are off so output is platform-neutral.
 */
export const generateSdk = <E>(
  config: Omit<UserConfig, 'input' | 'output'>,
  fixture: string,
  outputPath: string,
  generator: Layer.Layer<GeneratorService, E>,
) =>
  initConfigsEffect(
    {
      ...config,
      input: fixturePath(fixture),
      output: { format: false, lint: false, path: outputPath },
    },
    false,
  ).pipe(
    Effect.flatMap(createClientProgram),
    Effect.provide(Layer.merge(generator, ConfigurationService.layer)),
  )

/**
 * Canonicalize a fixture the way the artifact workflows do.
 * @param fixture - Fixture file name; its extension selects JSON or YAML parsing.
 * @returns A lazy canonical contract, failing with the read error or `ArtifactWorkflowError`; needs `FileSystem`.
 */
export const loadCanonical = Effect.fn('test.platform.loadCanonical')(
  function* (fixture: string) {
    const fs = yield* FileSystem.FileSystem
    const content = yield* fs.readFileString(fixturePath(fixture))
    return yield* canonicalizeSpecification({ content, filename: fixture })
  },
)
