/**
 * Compares folders that may not exist yet. Two paths can name one folder
 * through a symbolic link or, on macOS and Windows, through another spelling,
 * so a check that protects files resolves both with `realPath` and compares
 * them with `holds` or `overlap`.
 */
import * as Effect from 'effect/Effect'
import type * as PlatformError from 'effect/PlatformError'
import type { PathDeps } from './folder-paths.types'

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
  deps: PathDeps,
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
  path: PathDeps['path'],
  target: string,
  parent: string,
): boolean => {
  const relative = path.relative(parent, target)
  return relative.split(path.sep)[0] !== '..' && !path.isAbsolute(relative)
}

/**
 * Drop the differences that some systems ignore in a name.
 * @param value - Path or file name.
 * @returns It in one Unicode form and in lower case.
 */
export const fold = (value: string): string =>
  value.normalize('NFC').toLowerCase()

/**
 * Whether a folder is another folder or lies below it. Case and Unicode form
 * are ignored on every system: macOS and Windows treat such spellings as one
 * folder, and elsewhere a needless refusal costs less than lost files.
 * @param path - Platform path service.
 * @param folder - Real path of a folder.
 * @param parent - Real path of the folder it may be in.
 * @returns `true` when `parent` holds `folder`.
 */
export const holds = (
  path: PathDeps['path'],
  folder: string,
  parent: string,
): boolean => isWithin(path, fold(folder), fold(parent))

/**
 * Whether two folders are the same or one is inside the other.
 * @param deps - Platform services.
 * @param first - Absolute folder; it may not exist yet.
 * @param second - Absolute folder; it may not exist yet.
 * @returns `true` when they overlap; fails when a path cannot be resolved.
 */
export const overlap = Effect.fn('folders.overlap')(function* (
  deps: PathDeps,
  first: string,
  second: string,
) {
  const one = yield* realPath(deps, first)
  const other = yield* realPath(deps, second)
  return holds(deps.path, one, other) || holds(deps.path, other, one)
})

/**
 * Resolve a folder below a root to the folder it really is: links are
 * followed and existing parts get the spelling they have on disk, because a
 * workspace pattern written with another one matches nothing on Linux.
 * @param deps - Platform services.
 * @param root - Real path of the root.
 * @param relative - Folder relative to the root; it may not exist yet.
 * @returns The absolute real folder, which a link can place outside the root.
 */
export const folderOnDisk = Effect.fn('folders.onDisk')(function* (
  deps: PathDeps,
  root: string,
  relative: string,
) {
  let current = root
  for (const name of relative.split(deps.path.sep)) {
    const typed = deps.path.join(current, name)
    const exists = yield* deps.fs.exists(typed)
    const names = exists ? yield* deps.fs.readDirectory(current) : []
    const spelled = names.includes(name)
      ? name
      : names.find((entry) => fold(entry) === fold(name))
    current = yield* realPath(deps, deps.path.join(current, spelled ?? name))
  }
  return current
})
