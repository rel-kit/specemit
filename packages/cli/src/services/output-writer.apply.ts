/**
 * The second half of a commit: writes the folders `preparePackage` found
 * changes in, one after the other. Each folder is complete before the next one
 * starts, and a failure lists everything that is already on disk, also from
 * the folders before.
 */
import * as Effect from 'effect/Effect'
import { OutputWriteFailed } from '../errors'
import { formatManifestText } from '../manifest/manifest.format'
import { applyCommit } from './output-writer.disk'
import type { OutputWriterDeps, PreparedPackage } from './output-writer.types'

/**
 * Write one prepared folder, with its manifest laid out by the run's formatter.
 * @param deps - Platform services.
 * @param prepared - Folder from `preparePackage`.
 * @param shownIn - Folder put before paths in messages; empty for none.
 * @returns Diagnostics of formatting the manifest; `OutputWriteFailed` when writing fails.
 */
const applyPackage = Effect.fn('OutputWriter.applyPackage')(function* (
  deps: OutputWriterDeps,
  prepared: PreparedPackage,
  shownIn: string,
) {
  const { text, diagnostics } = yield* formatManifestText(prepared.manifest)
  yield* applyCommit(deps, prepared, text, shownIn)
  return diagnostics
})

/**
 * List what a folder's commit puts on disk or removes.
 * @param deps - Platform services.
 * @param prepared - Folder of the monorepo layout.
 * @returns Paths relative to the working directory, the manifest last.
 */
const filesOf = (
  { path }: OutputWriterDeps,
  { root, diffs, manifestDisplay }: PreparedPackage,
): ReadonlyArray<string> => [
  ...diffs.flatMap(({ folder, created, changed, deleted }) =>
    [...created, ...changed, ...deleted].map((file) =>
      path.join(root, folder, file),
    ),
  ),
  manifestDisplay,
]

/**
 * Write the folders that change, one after the other.
 * @param deps - Platform services.
 * @param changing - Prepared folders with changes.
 * @param monorepo - Whether the folders are packages, whose paths are shown with their folder.
 * @returns Diagnostics of formatting the manifests; `OutputWriteFailed` also lists the files of the folders written before.
 */
export const applyPackages = (
  deps: OutputWriterDeps,
  changing: ReadonlyArray<PreparedPackage>,
  monorepo: boolean,
) =>
  Effect.forEach(changing, (folder, index) =>
    applyPackage(deps, folder, monorepo ? folder.root : '').pipe(
      Effect.mapError(
        ({ path, detail, changed = [] }) =>
          new OutputWriteFailed({
            path,
            detail,
            changed: [
              ...changing.slice(0, index).flatMap((p) => filesOf(deps, p)),
              ...changed,
            ],
          }),
      ),
    ),
  )
