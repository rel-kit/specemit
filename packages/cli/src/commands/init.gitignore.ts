/**
 * Keeps the preview's working folder out of version control: when `init`
 * writes a config in a project that has a `.gitignore`, `.specemit/` is
 * appended to it unless a line already ignores it. A project without a
 * `.gitignore` is left alone (Specemit never creates one).
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as FileSystem from 'effect/FileSystem'
import * as Path from 'effect/Path'
import { OutputWriteFailed } from '../errors'
import { WorkingDirectory } from '../services/working-directory'

/** Lines that already ignore the preview folder. */
const ignored = new Set([
  '.specemit',
  '.specemit/',
  '/.specemit',
  '/.specemit/',
])

/**
 * Append `.specemit/` to the project's `.gitignore` when needed.
 * @returns Whether the file was changed; `OutputWriteFailed` when it cannot be written.
 */
export const ignorePreviewFolder = Effect.fn('cli.init.gitignore')(
  function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path
    const file = path.join(yield* WorkingDirectory, '.gitignore')
    const text = yield* fs.readFileString(file).pipe(Effect.option)
    if (Option.isNone(text)) return false
    if (text.value.split(/\r?\n/).some((line) => ignored.has(line.trim())))
      return false
    const separator = text.value === '' || text.value.endsWith('\n') ? '' : '\n'
    yield* fs
      .writeFileString(
        file,
        `${text.value}${separator}# specemit preview\n.specemit/\n`,
      )
      .pipe(
        Effect.mapError(
          (error) =>
            new OutputWriteFailed({
              path: '.gitignore',
              detail: error.message,
            }),
        ),
      )
    return true
  },
)
