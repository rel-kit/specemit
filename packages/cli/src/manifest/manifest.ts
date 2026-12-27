/**
 * Reading `specemit.manifest.json`. `readManifest` decodes an existing file:
 * an unknown `manifestVersion` or a malformed file is `ManifestInvalid`
 * (exit 2), and a missing file means the folder has no owned output yet.
 * Building and encoding live in `manifest.build.ts` and `manifest.encode.ts`;
 * `OutputWriter` is the only caller of all three.
 */
import * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import * as Option from 'effect/Option'
import * as Schema from 'effect/Schema'
import { ManifestInvalid } from '../errors'
import {
  currentManifestVersion,
  Manifest,
  ManifestVersionProbe,
} from './manifest.schemas'
import type { ManifestDocument } from './manifest.types'

/** File name of the manifest at the output folder root. */
export const manifestFileName = 'specemit.manifest.json'

/**
 * Decode an existing manifest, if there is one.
 * @param fs - Platform file system.
 * @param file - Absolute manifest path.
 * @param display - Path shown in errors.
 * @returns The manifest, none when the file does not exist, or `ManifestInvalid`.
 */
export const readManifest = Effect.fn('Manifest.read')(function* (
  fs: FileSystem.FileSystem,
  file: string,
  display: string,
) {
  const invalid = (detail: string) =>
    new ManifestInvalid({ path: display, detail })
  const exists = yield* fs
    .exists(file)
    .pipe(Effect.mapError((e) => invalid(e.message)))
  if (!exists) return Option.none<ManifestDocument>()
  const text = yield* fs
    .readFileString(file)
    .pipe(Effect.mapError((e) => invalid(e.message)))
  const probe = yield* Schema.decodeUnknownEffect(
    Schema.fromJsonString(ManifestVersionProbe),
  )(text).pipe(
    Effect.mapError(() =>
      invalid('not valid JSON with a numeric manifestVersion'),
    ),
  )
  if (probe.manifestVersion !== currentManifestVersion)
    return yield* invalid(
      `manifestVersion ${probe.manifestVersion} is not supported; this CLI reads version ${currentManifestVersion}`,
    )
  const manifest = yield* Schema.decodeUnknownEffect(
    Schema.fromJsonString(Manifest),
  )(text).pipe(
    Effect.mapError((e) => invalid(e.message.split('\n')[0] ?? e.message)),
  )
  return Option.some(manifest)
})
