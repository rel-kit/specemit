/**
 * Reading and writing the single files a command names directly: the Postman
 * collection `postman sync` updates, its `--report` file and the `schema`
 * input and `-o` output. Relative paths resolve against `WorkingDirectory`
 * like every other command-line path. A file that cannot be read is
 * `SpecUnreachable` (exit 3, unreachable input) with a reason a user can act
 * on and the flag to check, never the platform's error text; a file that
 * cannot be written is `OutputWriteFailed` (exit 1). Folder output and the manifest stay with
 * `OutputWriter`; nothing here is a generated target.
 */
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Path from 'effect/Path'
import { OutputWriteFailed, SpecUnreachable } from '../errors'
import { WorkingDirectory } from './working-directory'

/** Reasons for the file-system failures a named input file can hit. */
const readReasons: Readonly<Record<string, string>> = {
  NotFound: 'file not found',
  PermissionDenied: 'permission denied',
  BadResource: 'not a file',
}

/**
 * Read a text file named on the command line.
 * @param file - Path as typed; relative to the working directory.
 * @param flag - Flag or argument that named it, for the message.
 * @returns The contents; `SpecUnreachable` naming the file and the flag when it cannot be read.
 */
export const readTextFile = Effect.fn('file.read')(function* (
  file: string,
  flag: string,
) {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const cwd = yield* WorkingDirectory
  return yield* fs.readFileString(path.resolve(cwd, file)).pipe(
    Effect.mapError(
      (error) =>
        new SpecUnreachable({
          source: { kind: 'file', display: file },
          reason: `${readReasons[error.reason._tag] ?? 'the file could not be read'}. Check the path given for ${flag}.`,
        }),
    ),
  )
})

/**
 * Write a text file, creating its folder.
 * @param file - Path as typed; relative to the working directory.
 * @param content - UTF-8 contents.
 * @returns Completion; `OutputWriteFailed` when writing fails.
 */
export const writeTextFile = Effect.fn('file.write')(function* (
  file: string,
  content: string,
) {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const cwd = yield* WorkingDirectory
  const absolute = path.resolve(cwd, file)
  yield* fs.makeDirectory(path.dirname(absolute), { recursive: true }).pipe(
    Effect.flatMap(() => fs.writeFileString(absolute, content)),
    Effect.mapError(
      (error) => new OutputWriteFailed({ path: file, detail: error.message }),
    ),
  )
})
