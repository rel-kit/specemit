/**
 * Disk operations for `OutputWriter`: listing the files under a target folder
 * and applying a commit. A commit writes every new or changed file and the
 * manifest into a scoped staging folder next to the output folder, then
 * deletes owned files that are no longer produced, moves the staged files into
 * place and moves the manifest last. If anything fails before that final move,
 * the old manifest still describes the folder; the staging folder is removed
 * by its scope on success, failure or interruption.
 */
import * as Effect from 'effect/Effect'
import type * as PlatformError from 'effect/PlatformError'
import { OutputWriteFailed } from '../errors'
import { manifestFileName } from '../manifest/manifest'
import type { TargetPlan } from '../targets/target.types'
import type {
  OutputWriterDeps,
  StagedMove,
  TargetDiff,
} from './output-writer.types'

/**
 * Translate a platform failure for one path.
 * @param display - Path shown to the user.
 * @returns A mapper to `OutputWriteFailed` (exit 1).
 */
export const failedAt =
  (display: string) => (error: PlatformError.PlatformError) =>
    new OutputWriteFailed({ path: display, detail: error.message })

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
 * Write the new and changed files of every plan into the staging folder.
 * @param deps - Platform services.
 * @param staging - Absolute staging folder.
 * @param outDir - Absolute output folder.
 * @param plans - Plans being committed.
 * @param diffs - Their diffs, in the same order.
 * @returns The moves to perform after stale files are deleted.
 */
const stageFiles = (
  deps: OutputWriterDeps,
  staging: string,
  outDir: string,
  plans: ReadonlyArray<TargetPlan>,
  diffs: ReadonlyArray<TargetDiff>,
) =>
  Effect.forEach(plans, (plan, index) => {
    const wanted = new Set([
      ...(diffs[index]?.created ?? []),
      ...(diffs[index]?.changed ?? []),
    ])
    const files = plan.files.filter((file) => wanted.has(file.path))
    return Effect.forEach(files, (file) => {
      const relative = deps.path.join(plan.target, ...file.path.split('/'))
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
        Effect.mapError(failedAt(relative)),
        Effect.as({
          from,
          to: deps.path.join(outDir, relative),
          display: relative,
        }),
      )
    })
  }).pipe(Effect.map((moves): ReadonlyArray<StagedMove> => moves.flat()))

/**
 * Apply a commit through a staging folder; see the module overview for ordering.
 * @param deps - Platform services.
 * @param outDir - Absolute output folder.
 * @param plans - Plans being committed.
 * @param diffs - Their diffs, in the same order.
 * @param manifest - Encoded manifest, written last.
 * @param manifestDisplay - Manifest path shown in failures.
 * @returns A lazy, scoped commit.
 */
export const applyCommit = (
  deps: OutputWriterDeps,
  outDir: string,
  plans: ReadonlyArray<TargetPlan>,
  diffs: ReadonlyArray<TargetDiff>,
  manifest: string,
  manifestDisplay: string,
) =>
  Effect.scoped(
    Effect.gen(function* () {
      const { fs, path } = deps
      const parent = path.dirname(outDir)
      yield* fs
        .makeDirectory(outDir, { recursive: true })
        .pipe(Effect.mapError(failedAt(outDir)))
      const staging = yield* fs
        .makeTempDirectoryScoped({
          directory: parent,
          prefix: `.${path.basename(outDir)}.staging-`,
        })
        .pipe(Effect.mapError(failedAt(parent)))
      const moves = yield* stageFiles(deps, staging, outDir, plans, diffs)
      const stagedManifest = path.join(staging, 'manifest.json')
      yield* fs
        .writeFileString(stagedManifest, manifest)
        .pipe(Effect.mapError(failedAt(manifestDisplay)))
      for (const diff of diffs) {
        const root = path.join(outDir, diff.target)
        for (const file of diff.deleted) {
          const absolute = path.join(root, ...file.split('/'))
          yield* fs
            .remove(absolute, { force: true })
            .pipe(Effect.mapError(failedAt(`${diff.target}/${file}`)))
          yield* pruneEmptyParents(deps, root, absolute)
        }
      }
      for (const move of moves) {
        yield* fs
          .makeDirectory(path.dirname(move.to), { recursive: true })
          .pipe(
            Effect.andThen(fs.rename(move.from, move.to)),
            Effect.mapError(failedAt(move.display)),
          )
      }
      yield* fs
        .rename(stagedManifest, path.join(outDir, manifestFileName))
        .pipe(Effect.mapError(failedAt(manifestDisplay)))
    }),
  )
