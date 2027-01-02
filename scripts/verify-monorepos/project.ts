/**
 * Writes a test project's files and compares the project before and after the
 * setup. Files are formatted with the project's own Prettier options, so its
 * format check passes before Specemit runs.
 */
import path from 'node:path'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import { format } from 'prettier'
import { OutputFailed } from '../verify-cli-package/verify.errors'
import type { ProjectFiles, ProjectSnapshot } from './project.types'

/** Folders that installs, builds and caches fill. */
const ignored = new Set(['node_modules', 'dist', '.nx', '.turbo', '.yarn'])

/** Extensions Prettier formats here. */
const formatted = /\.(json|ts|ya?ml|html)$/

/**
 * Turn any failure of a file operation into `OutputFailed`.
 * @param file - Path involved.
 * @returns The mapping.
 */
const failedOn = (file: string) => (error: { readonly message: string }) =>
  new OutputFailed({ path: file, detail: error.message })

/**
 * Write files below a root, formatted.
 * @param root - Absolute project root.
 * @param files - Contents by path.
 * @returns Nothing; `OutputFailed` names the file that could not be written.
 */
export const writeProject = Effect.fn('Monorepos.writeProject')(function* (
  root: string,
  files: ProjectFiles,
) {
  const fs = yield* FileSystem.FileSystem
  for (const [file, text] of Object.entries(files)) {
    const target = path.join(root, file)
    const content = formatted.test(file)
      ? yield* Effect.tryPromise({
          try: () =>
            format(text, { filepath: target, semi: false, singleQuote: true }),
          catch: (cause) =>
            new OutputFailed({ path: file, detail: String(cause) }),
        })
      : text
    yield* fs
      .makeDirectory(path.dirname(target), { recursive: true })
      .pipe(
        Effect.andThen(fs.writeFileString(target, content)),
        Effect.mapError(failedOn(file)),
      )
  }
})

/**
 * Hash every file of a project but the installed, built and cached ones.
 * @param root - Absolute project root.
 * @returns Hashes by relative path; `OutputFailed` when something cannot be read.
 */
export const snapshotProject = Effect.fn('Monorepos.snapshot')(
  function* (root: string) {
    const fs = yield* FileSystem.FileSystem
    const snapshot: Record<string, string> = {}
    const pending = ['']
    while (pending.length > 0) {
      const folder = pending.pop() ?? ''
      for (const name of yield* fs.readDirectory(path.join(root, folder))) {
        if (ignored.has(name)) continue
        const file = path.posix.join(folder, name)
        const info = yield* fs.stat(path.join(root, file))
        if (info.type === 'Directory') pending.push(file)
        else
          snapshot[file] = Bun.hash(
            yield* fs.readFile(path.join(root, file)),
          ).toString()
      }
    }
    return snapshot satisfies ProjectSnapshot
  },
  Effect.mapError(failedOn('project')),
)

/**
 * List the existing files that differ between two snapshots.
 * @param before - Earlier snapshot.
 * @param after - Later snapshot.
 * @returns Sorted paths of files that were changed or deleted; new files are left out.
 */
export const changedFiles = (
  before: ProjectSnapshot,
  after: ProjectSnapshot,
): ReadonlyArray<string> =>
  Object.keys(before)
    .filter((file) => after[file] !== before[file])
    .sort()
