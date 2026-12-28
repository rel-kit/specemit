/**
 * Writes a composed site as static files for `specemit preview --build`,
 * after `preview.destination.ts` has checked that nothing of the project, its
 * output or the user is lost. Only files an earlier build recorded are
 * deleted, never the folder itself, so a file that appears after the check and
 * a destination that is a link both survive; folders left empty stay. A
 * platform failure is `OutputWriteFailed` (exit 1).
 */
import * as Effect from 'effect/Effect'
import { OutputWriteFailed } from '../errors'
import { requireDestination } from './preview.destination'
import { buildRecord, buildRecordFile } from './preview.record'
import type { BuildOptions, ComposedSite, PreviewDeps } from './preview.types'

/**
 * Write a site.
 * @param deps - Platform services.
 * @param site - Composed site.
 * @param options - Absolute destination folder, and whether an earlier build may be replaced.
 * @returns A lazy write; `UsageError` when the destination must not be replaced, `OutputWriteFailed` when a file cannot be written.
 */
export const writeSite = Effect.fn('PreviewSite.write')(function* (
  deps: PreviewDeps,
  site: ComposedSite,
  options: BuildOptions,
) {
  const { fs, path } = deps
  const { destination } = options
  const earlier = yield* requireDestination(deps, site, options)
  const failed = (target: string) => (error: { readonly message: string }) =>
    new OutputWriteFailed({ path: target, detail: error.message })
  // Encoded before anything is deleted, so a site that cannot be recorded changes nothing.
  const record = yield* buildRecord(site).pipe(
    Effect.mapError(failed(buildRecordFile)),
  )
  // The record goes last of the old files and first of the new ones, so a
  // build stopped at any point still counts as an earlier build.
  yield* Effect.forEach(
    earlier.filter((file) => file !== buildRecordFile),
    (file) =>
      fs
        .remove(path.join(destination, ...file.split('/')), { force: true })
        .pipe(Effect.mapError(failed(file))),
    { concurrency: 8, discard: true },
  )
  yield* fs
    .makeDirectory(destination, { recursive: true })
    .pipe(
      Effect.andThen(
        fs.writeFileString(path.join(destination, buildRecordFile), record),
      ),
      Effect.mapError(failed(destination)),
    )
  yield* Effect.forEach(
    site.files,
    (file) => {
      const target = path.join(destination, ...file.path.split('/'))
      const write =
        'content' in file
          ? fs.writeFileString(target, file.content)
          : fs.copyFile(file.copyFrom, target)
      return fs
        .makeDirectory(path.dirname(target), { recursive: true })
        .pipe(Effect.andThen(write), Effect.mapError(failed(file.path)))
    },
    { concurrency: 8, discard: true },
  )
})
