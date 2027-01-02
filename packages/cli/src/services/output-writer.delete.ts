/**
 * Deletes the generated files a commit no longer produces, and translates
 * platform failures of a commit into `OutputWriteFailed`. Only files the
 * previous manifest lists reach this module.
 */
import * as Effect from 'effect/Effect'
import type * as PlatformError from 'effect/PlatformError'
import * as Ref from 'effect/Ref'
import { OutputWriteFailed } from '../errors'
import type { OutputWriterDeps, PreparedPackage } from './output-writer.types'

/**
 * Translate a platform failure for one path.
 * @param display - Path shown to the user.
 * @returns A mapper to `OutputWriteFailed` (exit 1).
 */
export const failedAt =
  (display: string) => (error: PlatformError.PlatformError) =>
    new OutputWriteFailed({ path: display, detail: error.message })

/**
 * Remove empty folders between a deleted file and its target folder.
 * @param deps - Platform services.
 * @param root - Target folder, never removed.
 * @param file - Absolute path of the deleted file.
 * @returns A lazy prune; a non-empty folder stops it.
 */
const pruneEmptyParents = (
  deps: OutputWriterDeps,
  root: string,
  file: string,
) =>
  Effect.gen(function* () {
    const { fs, path } = deps
    for (
      let dir = path.dirname(file);
      dir.startsWith(`${root}${path.sep}`);
      dir = path.dirname(dir)
    ) {
      const entries = yield* fs
        .readDirectory(dir)
        .pipe(Effect.orElseSucceed(() => ['?']))
      if (entries.length > 0) return
      yield* fs.remove(dir).pipe(Effect.ignore)
    }
  })

/**
 * Delete the owned files that are no longer produced.
 * @param deps - Platform services.
 * @param prepared - Folder being committed.
 * @param shownIn - Folder put before paths in messages; empty for none.
 * @param done - Receives the path of each deleted file.
 * @returns Completion; `OutputWriteFailed` for the first file that stays.
 */
export const deleteStale = Effect.fn('OutputWriter.deleteStale')(function* (
  deps: OutputWriterDeps,
  { directory, diffs }: PreparedPackage,
  shownIn: string,
  done: Ref.Ref<ReadonlyArray<string>>,
) {
  const { fs, path } = deps
  for (const diff of diffs) {
    const root = path.join(directory, diff.folder)
    for (const file of diff.deleted) {
      const absolute = path.join(root, ...file.split('/'))
      const display = path.join(shownIn, diff.folder, file)
      yield* fs
        .remove(absolute, { force: true })
        .pipe(Effect.mapError(failedAt(display)))
      yield* Ref.update(done, (files) => [...files, display])
      yield* pruneEmptyParents(deps, root, absolute)
    }
  }
})
