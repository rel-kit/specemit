/**
 * The record that lets `specemit preview --build --force` replace its own
 * earlier build and nothing else. A build lists its files in
 * `preview-files.json`; a later one compares that list with what the folder
 * holds now. Anything not listed (a `CNAME`, a `.git` folder, a whole project
 * the build was copied into) belongs to the user.
 */
import * as Effect from 'effect/Effect'
import * as Schema from 'effect/Schema'
import { BuildRecordText } from './preview.record.schemas'
import type { ComposedSite, FolderContents, PreviewDeps } from './preview.types'

/** File name of the record, at the root of a built site. */
export const buildRecordFile = 'preview-files.json'

/** Files the system adds to folders people open; neither the user's nor ours. */
const systemFiles: ReadonlySet<string> = new Set(['.DS_Store', 'Thumbs.db'])

/**
 * The record of a site.
 * @param site - Composed site.
 * @returns Text of `preview-files.json`; fails with a schema error when a path leaves the folder.
 */
export const buildRecord = ({ files }: ComposedSite) =>
  Schema.encodeEffect(BuildRecordText)({
    generator: 'specemit preview',
    files: files.map(({ path }) => path),
  })

/**
 * Read which files an earlier build wrote.
 * @param deps - Platform services.
 * @param folder - Absolute folder.
 * @returns The paths, the record included; none without a readable record.
 */
const recordedFiles = (deps: PreviewDeps, folder: string) =>
  deps.fs.readFileString(deps.path.join(folder, buildRecordFile)).pipe(
    Effect.flatMap(Schema.decodeEffect(BuildRecordText)),
    Effect.map(({ files }) => new Set([buildRecordFile, ...files])),
    Effect.orElseSucceed(() => new Set<string>()),
  )

/**
 * Compare a folder with the record in it. A link counts as the user's: writing
 * or deleting through it would reach files elsewhere.
 * @param deps - Platform services.
 * @param folder - Absolute path of an existing folder.
 * @returns The earlier build's files that are still there, and one entry that is not part of it, if any.
 */
export const inspectFolder = Effect.fn('PreviewSite.inspectFolder')(function* (
  deps: PreviewDeps,
  folder: string,
) {
  const { fs, path } = deps
  const recorded = yield* recordedFiles(deps, folder)
  // Without a record any entry decides, so a large unrelated folder is not walked.
  const entries = yield* fs.readDirectory(folder, {
    recursive: recorded.size > 0,
  })
  const names = entries
    .map((entry) => entry.split(path.sep).join('/'))
    .filter((entry) => !systemFiles.has(path.basename(entry)))
  const isForeign = Effect.fnUntraced(function* (name: string) {
    if (recorded.size === 0) return true
    const entry = path.join(folder, name)
    const isLink = yield* fs.readLink(entry).pipe(
      Effect.as(true),
      Effect.orElseSucceed(() => false),
    )
    if (isLink) return true
    return !recorded.has(name) && (yield* fs.stat(entry)).type !== 'Directory'
  })
  const foreign = yield* Effect.filter(names, isForeign, { concurrency: 8 })
  return {
    built: names.filter((name) => recorded.has(name)),
    foreign: foreign[0],
  } satisfies FolderContents
})
