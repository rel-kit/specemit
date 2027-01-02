/**
 * Replaces one text file in one step. The text goes to a temporary file beside
 * the target, which is then renamed over it, so a failure such as a full disk
 * leaves the old file complete.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import type * as PlatformError from 'effect/PlatformError'
import { isMissing, realPath } from './folder-paths'
import type { PathDeps } from './folder-paths.types'

/**
 * Follow a link to the file it names, also when that file does not exist.
 * @param deps - Platform services.
 * @param file - Absolute path.
 * @returns The path to write; a loop of links fails with the platform error.
 */
const linkTarget = (
  deps: PathDeps,
  file: string,
): Effect.Effect<string, PlatformError.PlatformError> =>
  deps.fs.realPath(file).pipe(
    Effect.catchIf(isMissing, () =>
      deps.fs.readLink(file).pipe(
        Effect.option,
        Effect.flatMap((link) =>
          Option.isSome(link)
            ? linkTarget(
                deps,
                deps.path.resolve(deps.path.dirname(file), link.value),
              )
            : realPath(deps, file),
        ),
      ),
    ),
  )

/**
 * Write a file in one step. A link stays a link and its target is replaced;
 * an existing file keeps its permissions.
 * @param deps - Platform services.
 * @param file - Absolute path; its folder, and that of a link's target, must exist.
 * @param content - New text.
 * @returns A lazy write that fails with the platform error and the old file unchanged.
 */
export const replaceFile = Effect.fn('files.replace')(function* (
  { fs, path }: PathDeps,
  file: string,
  content: string,
) {
  const target = yield* linkTarget({ fs, path }, file)
  const existing = yield* fs.stat(target).pipe(Effect.option)
  const folder = yield* fs.makeTempDirectoryScoped({
    directory: path.dirname(target),
    prefix: '.specemit-edit-',
  })
  const staged = path.join(folder, 'content')
  yield* fs.writeFileString(staged, content)
  if (Option.isSome(existing))
    yield* fs.chmod(staged, existing.value.mode & 0o777)
  yield* fs.rename(staged, target)
}, Effect.scoped)
