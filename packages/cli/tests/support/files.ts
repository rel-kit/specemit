/**
 * File helpers for CLI specs: a scoped temporary working directory, writing
 * input files, reading a file, and snapshotting a folder's paths and contents
 * so a spec can assert byte-identical output. All use the Node file system.
 */
import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'

/**
 * Create a temporary working directory removed when the test's scope closes.
 * @returns The absolute path; needs a `Scope`.
 */
export const tempDir = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem
  return yield* fs.makeTempDirectoryScoped({ prefix: 'specemit-cli-' })
}).pipe(Effect.provide(NodeFileSystem.layer))

/**
 * Write text files under a folder, creating parent folders.
 * @param root - Base folder.
 * @param files - Contents keyed by relative path.
 * @returns A lazy write.
 */
export const writeFiles = (
  root: string,
  files: Readonly<Record<string, string>>,
) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    for (const [file, content] of Object.entries(files)) {
      const absolute = `${root}/${file}`
      yield* fs.makeDirectory(absolute.slice(0, absolute.lastIndexOf('/')), {
        recursive: true,
      })
      yield* fs.writeFileString(absolute, content)
    }
  }).pipe(Effect.provide(NodeFileSystem.layer))

/**
 * Read a text file.
 * @param file - Absolute path.
 * @returns Its contents.
 */
export const readText = (file: string) =>
  FileSystem.FileSystem.use((fs) => fs.readFileString(file)).pipe(
    Effect.provide(NodeFileSystem.layer),
  )

/**
 * List files under a folder with their contents, for byte-identical comparisons.
 * @param root - Folder to snapshot.
 * @returns Relative paths mapped to contents, or an empty record when the folder is missing.
 */
export const snapshot = (root: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    if (!(yield* fs.exists(root))) return {}
    const entries = yield* fs.readDirectory(root, { recursive: true })
    const result: Record<string, string> = {}
    for (const entry of entries.sort()) {
      const info = yield* fs.stat(`${root}/${entry}`)
      if (info.type === 'File')
        result[entry] = yield* fs.readFileString(`${root}/${entry}`)
    }
    return result
  }).pipe(Effect.provide(NodeFileSystem.layer))
