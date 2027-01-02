/**
 * Decides whether `specemit preview --build` may write to a destination, and
 * which files of an earlier build it deletes first. Everything that could lose
 * work is refused here, before anything is touched: a file, an earlier build
 * without `--force`, and, forced or not, a folder that holds anything Specemit
 * did not build, contains the project or overlaps the generated output.
 * Folders are compared by their real path, so a symbolic link or another
 * spelling of the same folder does not get past the check.
 */
import * as Effect from 'effect/Effect'
import { OutputWriteFailed, UsageError } from '../errors'
import { WorkingDirectory } from '../services/working-directory'
import { isMissing, isWithin, realPath } from './preview.paths'
import { inspectFolder } from './preview.record'
import type { BuildOptions, ComposedSite, PreviewDeps } from './preview.types'

/**
 * Whether a folder is another folder or lies below it. Case and Unicode form
 * are ignored on every system: macOS and Windows treat such spellings as one
 * folder, and elsewhere a needless refusal costs less than a deleted project.
 * @param path - Platform path service.
 * @param folder - Real path of a folder.
 * @param parent - Real path of the folder it may be in.
 * @returns `true` when `parent` holds `folder`.
 */
const holds = (
  path: PreviewDeps['path'],
  folder: string,
  parent: string,
): boolean => {
  const fold = (value: string) => value.normalize('NFC').toLowerCase()
  return isWithin(path, fold(folder), fold(parent))
}

/**
 * Whether replacing the destination would touch the project or its output.
 * @param deps - Platform services.
 * @param folders - Absolute folders the site was composed from.
 * @param destination - Absolute destination.
 * @returns `true` when they overlap.
 */
const overlapsProject = Effect.fnUntraced(function* (
  deps: PreviewDeps,
  folders: ReadonlyArray<string>,
  destination: string,
) {
  const target = yield* realPath(deps, destination)
  const project = yield* realPath(deps, yield* WorkingDirectory)
  const outputs = yield* Effect.forEach(folders, (folder) =>
    realPath(deps, folder),
  )
  return (
    holds(deps.path, project, target) ||
    outputs.some(
      (output) =>
        holds(deps.path, output, target) || holds(deps.path, target, output),
    )
  )
})

/**
 * Check what is at the destination now.
 * @param deps - Platform services.
 * @param options - Absolute destination, and whether an earlier build may be replaced.
 * @returns Files of the earlier build to delete, none for a new folder; `UsageError` for a file, a folder with other files, or an earlier build unless `force`.
 */
const requireReplaceable = Effect.fnUntraced(function* (
  deps: PreviewDeps,
  { destination, force }: BuildOptions,
) {
  // Only the destination itself may be missing: a file that disappears while
  // the folder is inspected must not make it count as a new one.
  const type = yield* deps.fs.stat(destination).pipe(
    Effect.map((info) => info.type),
    Effect.catchIf(isMissing, () => Effect.succeed(undefined)),
  )
  if (type === undefined) return []
  if (type !== 'Directory')
    return yield* new UsageError({
      detail: `${destination} is a file; choose a folder for --build.`,
    })
  const { built, foreign } = yield* inspectFolder(deps, destination)
  if (foreign !== undefined)
    return yield* new UsageError({
      detail: `${destination} holds files that Specemit did not build, such as ${foreign}; choose a new or empty folder for --build.`,
    })
  if (built.length > 0 && !force)
    return yield* new UsageError({
      detail: `${destination} holds an earlier build; pass --force to replace it.`,
    })
  return built
})

/**
 * Check that every generated file the site copies can be read, so that a
 * missing one is reported while the previous build still exists.
 * @param deps - Platform services.
 * @param site - Composed site.
 * @returns Nothing; `UsageError` naming the first file that cannot be read.
 */
const requireSources = (deps: PreviewDeps, { files }: ComposedSite) =>
  Effect.forEach(
    files.flatMap((file) => ('copyFrom' in file ? [file.copyFrom] : [])),
    (source) =>
      deps.fs.access(source, { readable: true }).pipe(
        Effect.mapError(
          () =>
            new UsageError({
              detail: `${source} cannot be read; regenerate with \`specemit generate\`.`,
            }),
        ),
      ),
    { concurrency: 8, discard: true },
  )

/**
 * Check that a site may be written to a destination; nothing is changed.
 * @param deps - Platform services.
 * @param site - Composed site.
 * @param options - Absolute destination, and whether an earlier build may be replaced.
 * @returns Files of an earlier build to delete first; `UsageError` when the destination must not be replaced, `OutputWriteFailed` when it cannot be inspected.
 */
export const requireDestination = Effect.fn('PreviewSite.requireDestination')(
  function* (deps: PreviewDeps, site: ComposedSite, options: BuildOptions) {
    const { destination } = options
    const folders = [site.outDir, ...(site.mcpDir ? [site.mcpDir] : [])]
    if (yield* overlapsProject(deps, folders, destination))
      return yield* new UsageError({
        detail: `--build cannot replace ${destination}, which belongs to the project or its generated output; choose a folder of its own.`,
      })
    const built = yield* requireReplaceable(deps, options)
    yield* requireSources(deps, site)
    return built
  },
  (effect, _deps, _site, { destination }) =>
    Effect.catchTag(effect, 'PlatformError', (error) =>
      Effect.fail(
        new OutputWriteFailed({ path: destination, detail: error.message }),
      ),
    ),
)
