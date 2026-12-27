/**
 * The `CaptureOutput` service: the only code that writes the PNGs into the
 * repository. Each capture goes to the landing page's public folder and, for
 * the four views the guide shows, to the guide's. A file whose bytes already
 * match is left alone, so an unchanged capture leaves no diff and no new
 * modification time; the SHA-256 of every file is reported so two runs can be
 * compared byte for byte.
 */
import { createHash } from 'node:crypto'
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import { OutputFailed } from './capture.errors'
import type { CapturedImage } from './capture.types'
import type { CaptureOutputShape, PublishedFile } from './capture-output.types'
export type * from './capture-output.types'

/** Public folders that receive captures: every view, then the guide's four. */
const destinations = [
  { folder: 'apps/docs/public/cli-preview', guideOnly: false },
  { folder: 'apps/guide/public/cli-preview', guideOnly: true },
] as const

/**
 * Write one file unless it already holds exactly these bytes.
 * @param file - Absolute path.
 * @param relative - Repository-relative path, for the report.
 * @param bytes - The PNG.
 * @returns What happened and the SHA-256; requires `FileSystem`.
 */
const writeIfChanged = Effect.fn('CaptureOutput.writeIfChanged')(function* (
  file: string,
  relative: string,
  bytes: Uint8Array,
) {
  const fs = yield* FileSystem.FileSystem
  const existing = yield* fs
    .readFile(file)
    .pipe(Effect.orElseSucceed(() => undefined))
  const same = existing !== undefined && Buffer.compare(existing, bytes) === 0
  if (!same) yield* fs.writeFile(file, bytes)
  const published: PublishedFile = {
    path: relative,
    status: same ? 'unchanged' : 'written',
    bytes: bytes.byteLength,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  }
  return published
})

/**
 * The files a capture is published as: the landing folder, plus the guide's for guide views.
 * @param image - The capture.
 * @returns Repository-relative paths.
 */
const destinationsOf = (image: CapturedImage) =>
  destinations
    .filter((place) => !place.guideOnly || image.view.inGuide)
    .map((place) => path.join(place.folder, image.fileName))

/** Publishes captures into the sites' public folders. */
export class CaptureOutput extends Context.Service<
  CaptureOutput,
  CaptureOutputShape
>()('specemit/capture/CaptureOutput') {
  /** Capture the file system once and define `publish`. */
  static readonly make = Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const publishOne = (
      repository: string,
      relative: string,
      bytes: Uint8Array,
    ) =>
      Effect.gen(function* () {
        const file = path.join(repository, relative)
        yield* fs.makeDirectory(path.dirname(file), { recursive: true })
        return yield* writeIfChanged(file, relative, bytes)
      }).pipe(
        Effect.provideService(FileSystem.FileSystem, fs),
        Effect.mapError(
          (error) =>
            new OutputFailed({ path: relative, detail: error.message }),
        ),
      )
    const publish: CaptureOutputShape['publish'] = (repository, images) =>
      Effect.forEach(
        images.flatMap((image) =>
          destinationsOf(image).map((relative) => ({
            relative,
            bytes: image.bytes,
          })),
        ),
        ({ relative, bytes }) => publishOne(repository, relative, bytes),
      )
    return CaptureOutput.of({ publish })
  })

  /** The live Layer; needs `FileSystem`. */
  static readonly layer = Layer.effect(this, this.make)
}
