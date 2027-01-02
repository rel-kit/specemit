/**
 * Replaces one text file in one step. The text goes to a temporary file beside
 * the target, which is then renamed over it, so a failure such as a full disk
 * leaves the old file complete.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { realPath } from './folder-paths'
import type { PathDeps } from './folder-paths.types'

/**
 * Write a file in one step. A link stays a link and its target is replaced;
 * an existing file keeps its permissions.
 * @param deps - Platform services.
 * @param file - Absolute path in an existing folder.
 * @param content - New text.
 * @returns A lazy write that fails with the platform error and the old file unchanged.
 */
export const replaceFile = Effect.fn('files.replace')(function* (
  { fs, path }: PathDeps,
  file: string,
  content: string,
) {
  const target = yield* realPath({ fs, path }, file)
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
