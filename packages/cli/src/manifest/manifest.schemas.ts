/**
 * Executable schema for `specemit.manifest.json`, the record of what the CLI
 * owns in an output folder. `manifest.ts` decodes the existing file with it
 * before any write and encodes new manifests deterministically. The manifest
 * holds hashes, relative paths and effective options only: no timestamps,
 * absolute paths, header values or other secrets. A file path that leaves its
 * target folder is refused when reading: the CLI deletes, copies and serves the
 * files a manifest lists, and the manifest may come from someone else.
 */
import * as Schema from 'effect/Schema'
import { isSafeRelativePath } from '../services/output-writer.plan'

/** The manifest format this CLI reads and writes. */
export const currentManifestVersion = 1

/** One generated file. */
const ManifestFile = Schema.Struct({
  /** Path relative to the target folder (the package folder in the monorepo layout), with `/` separators; never outside it. */
  path: Schema.String.check(
    Schema.makeFilter(isSafeRelativePath, {
      expected: 'a file path inside its target folder',
    }),
  ),
  /** SHA-256 of the file's bytes, lowercase hex. */
  sha256: Schema.String,
})

/** What the CLI wrote for one target. */
export const ManifestTarget = Schema.Struct({
  /** Effective options, with generator-independent names. */
  options: Schema.Record(Schema.String, Schema.Json),
  /** SHA-256 of the normalized document this target was generated from, which can be older than `source`; only in the monorepo layout, where `mcp` must match the `sdk` beside it. */
  canonicalSha256: Schema.optionalKey(Schema.String),
  /** Every file under the target folder the CLI owns, sorted by path. */
  files: Schema.Array(ManifestFile),
})

/** Where the specification came from. */
export const ManifestSource = Schema.Struct({
  /** Input kind. */
  kind: Schema.Literals(['file', 'url', 'stdin']),
  /** File path relative to the output folder, for `file`. */
  path: Schema.optionalKey(Schema.String),
  /** URL without credentials, query string or fragment, for `url`. */
  url: Schema.optionalKey(Schema.String),
  /** SHA-256 of the exact bytes read. */
  rawSha256: Schema.String,
  /** SHA-256 of the normalized OpenAPI 3.1 document. */
  canonicalSha256: Schema.String,
})

/** Targets recorded in the manifest; each key is optional. */
export const ManifestTargets = Schema.Struct({
  sdk: Schema.optionalKey(ManifestTarget),
  docs: Schema.optionalKey(ManifestTarget),
  scalar: Schema.optionalKey(ManifestTarget),
  postman: Schema.optionalKey(ManifestTarget),
  mcp: Schema.optionalKey(ManifestTarget),
  openapi: Schema.optionalKey(ManifestTarget),
})

/** The whole manifest. */
export const Manifest = Schema.Struct({
  /** Format version; unknown versions are rejected. */
  manifestVersion: Schema.Literal(currentManifestVersion),
  /** The CLI that wrote it. */
  cli: Schema.Struct({
    name: Schema.Literal('specemit'),
    version: Schema.String,
  }),
  /** `monorepo` when the folder is a package of a monorepo, whose file paths start at the folder itself; absent in the default layout. */
  layout: Schema.optionalKey(Schema.Literal('monorepo')),
  /** The specification it was generated from. */
  source: ManifestSource,
  /** The API's title and version from `info`. */
  api: Schema.Struct({ title: Schema.String, version: Schema.String }),
  /** Every target the folder holds. */
  targets: ManifestTargets,
})

/** Only the version field, read first so an unknown version gets a clear message. */
export const ManifestVersionProbe = Schema.Struct({
  manifestVersion: Schema.Number,
})
