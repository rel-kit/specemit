/**
 * Hashes of the generated files on disk, for `OutputWriter`'s diff. A file the
 * user edited no longer matches the hash the plan produces, so the diff
 * reports it as changed and the commit rewrites it. Only files that the
 * previous manifest owns and the plan still produces are read; unowned files
 * are never opened.
 */
import * as Effect from 'effect/Effect'
import { sha256 } from '@specemit/sdk-generator-shared/generator/artifact-workflows/hash'
import { failedAt } from './output-writer.delete'
import type { OutputWriterDeps } from './output-writer.types'

/**
 * Hash files under a target folder.
 * @param deps - Platform services.
 * @param directory - Absolute target folder.
 * @param display - Target folder as shown in failures.
 * @param files - Relative `/`-separated paths that exist on disk.
 * @returns SHA-256 of each file's bytes by path; `OutputWriteFailed` when one cannot be read.
 */
export const hashFilesOnDisk = Effect.fn('OutputWriter.hashFiles')(function* (
  deps: OutputWriterDeps,
  directory: string,
  display: string,
  files: ReadonlyArray<string>,
) {
  const entries = yield* Effect.forEach(files, (file) =>
    deps.fs.readFile(deps.path.join(directory, ...file.split('/'))).pipe(
      Effect.map((bytes) => [file, sha256(bytes)] as const),
      Effect.mapError(failedAt(`${display}/${file}`)),
    ),
  )
  return new Map(entries)
})
