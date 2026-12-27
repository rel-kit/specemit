/**
 * The `OutputTree` service: fingerprints a generated folder and checks it
 * against its `specemit.manifest.json`. `snapshot` walks the folder and hashes
 * every file with SHA-256 (bounded concurrency; the files are independent);
 * `manifestProblems` decodes the manifest with `effect/Schema` and requires
 * the folder to hold exactly the files the manifest lists, each with the
 * recorded hash, plus the manifest itself. Failures to read are `OutputFailed`;
 * a mismatch is returned as lines for the caller's check to report.
 */
import { createHash } from 'node:crypto'
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Schema from 'effect/Schema'
import type {
  FileFingerprint,
  OutputTreeShape,
  TreeSnapshot,
} from './output-tree.types'
import { OutputFailed } from './verify.errors'
export type * from './output-tree.types'

const manifestName = 'specemit.manifest.json'

/** The part of the manifest this check reads: every target's files and hashes. */
const Manifest = Schema.fromJsonString(
  Schema.Struct({
    targets: Schema.Record(
      Schema.String,
      Schema.Struct({
        files: Schema.Array(
          Schema.Struct({ path: Schema.String, sha256: Schema.String }),
        ),
      }),
    ),
  }),
)

/**
 * Hash one file and read its modification time.
 * @param directory - The folder being fingerprinted.
 * @param relative - The file's `/`-separated path inside it.
 * @returns The path with its fingerprint.
 */
const fingerprint = Effect.fn('OutputTree.fingerprint')(function* (
  directory: string,
  relative: string,
) {
  const fs = yield* FileSystem.FileSystem
  const absolute = path.join(directory, relative)
  const info = yield* fs.stat(absolute)
  if (info.type !== 'File') return undefined
  const bytes = yield* fs.readFile(absolute)
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const mtimeMs = info.mtime._tag === 'Some' ? info.mtime.value.getTime() : 0
  return [relative.split(path.sep).join('/'), { sha256, mtimeMs }] as const
})

/**
 * Fingerprint every file under a folder.
 * @param directory - Absolute folder.
 * @returns A path-ordered snapshot of its files.
 */
const takeSnapshot = Effect.fn('OutputTree.snapshot')(
  function* (directory: string) {
    const fs = yield* FileSystem.FileSystem
    const names = yield* fs.readDirectory(directory, { recursive: true })
    const entries = yield* Effect.forEach(
      names,
      (name) => fingerprint(directory, name),
      { concurrency: 16 },
    )
    const files = entries.filter((entry) => entry !== undefined)
    files.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return new Map<string, FileFingerprint>(files) satisfies TreeSnapshot
  },
  Effect.mapError(
    (error) => new OutputFailed({ path: 'snapshot', detail: error.message }),
  ),
)

/**
 * Compare a snapshot with the manifest in its folder.
 * @param directory - The output folder.
 * @param snapshot - Its snapshot.
 * @returns Problem lines; empty when the folder matches its manifest exactly.
 */
const compareToManifest = Effect.fn('OutputTree.manifestProblems')(
  function* (directory: string, snapshot: TreeSnapshot) {
    const fs = yield* FileSystem.FileSystem
    const text = yield* fs.readFileString(path.join(directory, manifestName))
    const manifest = yield* Schema.decodeUnknownEffect(Manifest)(text)
    const listed = new Map<string, string>(
      Object.entries(manifest.targets).flatMap(([target, entry]) =>
        entry.files.map(
          (file) => [`${target}/${file.path}`, file.sha256] as const,
        ),
      ),
    )
    const missing = [...listed.keys()]
      .filter((file) => !snapshot.has(file))
      .map((file) => `listed in the manifest but not on disk: ${file}`)
    const unlisted = [...snapshot.keys()]
      .filter((file) => file !== manifestName && !listed.has(file))
      .map((file) => `on disk but not in the manifest: ${file}`)
    const wrong = [...listed.entries()]
      .filter(
        ([file, sha]) =>
          snapshot.has(file) && snapshot.get(file)?.sha256 !== sha,
      )
      .map(([file]) => `hash differs from the manifest: ${file}`)
    return [...missing, ...unlisted, ...wrong]
  },
  Effect.mapError(
    (error) => new OutputFailed({ path: manifestName, detail: error.message }),
  ),
)

/** Fingerprints output folders and checks them against their manifests. */
export class OutputTree extends Context.Service<OutputTree, OutputTreeShape>()(
  'specemit/verify/OutputTree',
) {
  /** Capture the file system once; both operations run with it. */
  static readonly make = Effect.gen(function* () {
    const services = yield* Effect.context<FileSystem.FileSystem>()
    const snapshot: OutputTreeShape['snapshot'] = (directory) =>
      takeSnapshot(directory).pipe(Effect.provideContext(services))
    const manifestProblems: OutputTreeShape['manifestProblems'] = (
      directory,
      tree,
    ) =>
      compareToManifest(directory, tree).pipe(Effect.provideContext(services))
    return OutputTree.of({ snapshot, manifestProblems })
  })

  /** The live Layer; needs `FileSystem`. */
  static readonly layer = Layer.effect(this, this.make)
}
