/**
 * Disk operations for `OutputWriter`: listing the files under a target folder
 * and applying a commit. A commit writes every new or changed file and the
 * manifest into a scoped staging folder next to the output folder, then
 * deletes owned files that are no longer produced, moves the staged files into
 * place and moves the manifest last. If anything fails before that final move,
 * the old manifest still describes the folder; the staging folder is removed
 * by its scope on success, failure or interruption. A failure lists the files
 * that were already in place.
 */
import * as Effect from 'effect/Effect'
import * as Ref from 'effect/Ref'
import { OutputWriteFailed } from '../errors'
import { manifestFileName } from '../manifest/manifest'
import { deleteStale, failedAt } from './output-writer.delete'
import type {
  OutputWriterDeps,
  PreparedPackage,
  StagedMove,
} from './output-writer.types'

/**
 * List the files under a folder, recursively.
 * @param deps - Platform services.
 * @param directory - Absolute folder; a missing folder has no files.
 * @param display - Folder path shown in failures.
 * @returns Relative `/`-separated file paths (directories excluded).
 */
export const listFiles = Effect.fn('OutputWriter.listFiles')(function* (
  deps: OutputWriterDeps,
  directory: string,
  display: string,
) {
  const { fs, path } = deps
  if (!(yield* fs.exists(directory).pipe(Effect.mapError(failedAt(display)))))
    return []
  const entries = yield* fs
    .readDirectory(directory, { recursive: true })
    .pipe(Effect.mapError(failedAt(display)))
  const files = yield* Effect.filter(entries, (entry) =>
    fs.stat(path.join(directory, entry)).pipe(
      Effect.map((info) => info.type === 'File'),
      Effect.mapError(failedAt(path.join(display, entry))),
    ),
  )
  return files.map((file) => file.split(path.sep).join('/'))
})

/**
 * Write the new and changed files of every plan into the staging folder.
 * @param deps - Platform services.
 * @param staging - Absolute staging folder.
 * @param prepared - Folder being committed.
 * @param shownIn - Folder put before paths in messages; empty for none.
 * @returns The moves to perform after stale files are deleted.
 */
const stageFiles = (
  deps: OutputWriterDeps,
  staging: string,
  { directory, plans, diffs }: PreparedPackage,
  shownIn: string,
) =>
  Effect.forEach(plans, (plan, index) => {
    const wanted = new Set([
      ...(diffs[index]?.created ?? []),
      ...(diffs[index]?.changed ?? []),
    ])
    const files = plan.files.filter((file) => wanted.has(file.path))
    return Effect.forEach(files, (file) => {
      const relative = deps.path.join(plan.folder, ...file.path.split('/'))
      const display = deps.path.join(shownIn, relative)
      const from = deps.path.join(staging, relative)
      const write = deps.fs
        .makeDirectory(deps.path.dirname(from), { recursive: true })
        .pipe(
          Effect.andThen(
            typeof file.content === 'string'
              ? deps.fs.writeFileString(from, file.content)
              : deps.fs.writeFile(from, file.content),
          ),
        )
      return write.pipe(
        Effect.mapError(failedAt(display)),
        Effect.as({ from, to: deps.path.join(directory, relative), display }),
      )
    })
  }).pipe(Effect.map((moves): ReadonlyArray<StagedMove> => moves.flat()))

/**
 * Apply a commit through a staging folder; see the module overview for ordering.
 * @param deps - Platform services.
 * @param prepared - Folder being committed.
 * @param manifest - Manifest text, written last.
 * @param shownIn - Folder put before paths in messages; empty when they are shown relative to the output folder.
 * @returns A lazy, scoped commit; `OutputWriteFailed` names the file that failed and, in `changed`, those already written or deleted.
 */
export const applyCommit = Effect.fn('OutputWriter.applyCommit')(function* (
  deps: OutputWriterDeps,
  prepared: PreparedPackage,
  manifest: string,
  shownIn: string,
) {
  const { fs, path } = deps
  const { directory, manifestDisplay } = prepared
  const parent = path.dirname(directory)
  const done = yield* Ref.make<ReadonlyArray<string>>([])
  const apply = Effect.gen(function* () {
    yield* fs
      .makeDirectory(directory, { recursive: true })
      .pipe(Effect.mapError(failedAt(directory)))
    const staging = yield* fs
      .makeTempDirectoryScoped({
        directory: parent,
        prefix: `.${path.basename(directory)}.staging-`,
      })
      .pipe(Effect.mapError(failedAt(parent)))
    const moves = yield* stageFiles(deps, staging, prepared, shownIn)
    const stagedManifest = path.join(staging, 'manifest.json')
    yield* fs
      .writeFileString(stagedManifest, manifest)
      .pipe(Effect.mapError(failedAt(manifestDisplay)))
    yield* deleteStale(deps, prepared, shownIn, done)
    for (const move of moves) {
      yield* fs
        .makeDirectory(path.dirname(move.to), { recursive: true })
        .pipe(
          Effect.andThen(fs.rename(move.from, move.to)),
          Effect.mapError(failedAt(move.display)),
        )
      yield* Ref.update(done, (files) => [...files, move.display])
    }
    yield* fs
      .rename(stagedManifest, path.join(directory, manifestFileName))
      .pipe(Effect.mapError(failedAt(manifestDisplay)))
  })
  yield* Effect.scoped(apply).pipe(
    Effect.catchTag('Cli.OutputWriteFailed', ({ path: failed, detail }) =>
      Effect.flatMap(Ref.get(done), (changed) =>
        Effect.fail(new OutputWriteFailed({ path: failed, detail, changed })),
      ),
    ),
  )
})
