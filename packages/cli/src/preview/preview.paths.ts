/**
 * Path checks shared by the preview: resolving links of paths that may not
 * exist yet, whether one folder holds another, how the output folder is shown
 * on pages, and `requireInside`, which refuses output that links to files
 * elsewhere on the machine. A preview may show, and `--build` may publish, a
 * folder that came from someone else, so such a link could expose any file.
 */
import * as Effect from 'effect/Effect'
import type * as Path from 'effect/Path'
import type * as PlatformError from 'effect/PlatformError'
import { UsageError } from '../errors'
import type { PreviewDeps, PreviewFolder } from './preview.types'

/**
 * Whether a file system failure means that nothing is at the path.
 * @param error - Platform failure.
 * @returns `true` for a missing file or folder.
 */
export const isMissing = (error: PlatformError.PlatformError): boolean =>
  error.reason._tag === 'NotFound'

/**
 * Resolve the symbolic links of a path that may not exist yet.
 * @param deps - Platform services.
 * @param target - Absolute path.
 * @returns The real path of its closest existing folder, followed by the rest.
 */
export const realPath = (
  deps: PreviewDeps,
  target: string,
): Effect.Effect<string, PlatformError.PlatformError> =>
  deps.fs.realPath(target).pipe(
    Effect.catchIf(isMissing, (error) => {
      const parent = deps.path.dirname(target)
      return parent === target
        ? Effect.fail(error)
        : Effect.map(realPath(deps, parent), (folder) =>
            deps.path.join(folder, deps.path.basename(target)),
          )
    }),
  )

/**
 * Whether a path is a folder or lies below it, compared as written.
 * @param path - Platform path service.
 * @param target - Absolute path.
 * @param parent - Absolute path of the folder it may be in.
 * @returns `true` when `parent` holds `target`.
 */
export const isWithin = (
  path: Path.Path,
  target: string,
  parent: string,
): boolean => {
  const relative = path.relative(parent, target)
  return relative.split(path.sep)[0] !== '..' && !path.isAbsolute(relative)
}

/**
 * The output folder relative to the project, as pages show it.
 * @param path - Platform path service.
 * @param cwd - Working directory.
 * @param outDir - Absolute output folder.
 * @returns `./<folder>` with `/` separators (a `..` path as it is, `.` for the project itself); never an absolute path, so a folder on another Windows drive is shown by its name.
 */
export const projectPath = (
  path: Path.Path,
  cwd: string,
  outDir: string,
): string => {
  const relative = path.relative(cwd, outDir)
  if (path.isAbsolute(relative)) return path.basename(outDir) || '.'
  const shown = relative.split(path.sep).join('/')
  if (shown === '') return '.'
  return shown.startsWith('..') ? shown : `./${shown}`
}

/**
 * Refuse files of the output folder that are links to somewhere else. A link
 * that stays inside the folder is fine, and so is an output folder that is a
 * link itself. A missing file is left for its reader to report.
 * @param deps - Platform services.
 * @param folder - Output folder, or the MCP package's folder.
 * @param files - Absolute paths below that folder.
 * @returns Nothing; `UsageError` naming the first file that leaves the folder.
 */
export const requireInside = Effect.fn('PreviewSite.requireInside')(function* (
  deps: PreviewDeps,
  folder: PreviewFolder,
  files: ReadonlyArray<string>,
) {
  const real = (file: string) =>
    deps.fs.realPath(file).pipe(Effect.orElseSucceed(() => undefined))
  const root = (yield* real(folder.directory)) ?? folder.directory
  yield* Effect.forEach(
    files,
    Effect.fnUntraced(function* (file) {
      const target = yield* real(file)
      if (target === undefined || isWithin(deps.path, target, root)) return
      return yield* new UsageError({
        detail: `${file} links to a file outside ${folder.display}; replace the link with the file.`,
      })
    }),
    { concurrency: 8, discard: true },
  )
})
