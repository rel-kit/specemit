/**
 * Deterministic encoding of the manifest: fixed key order, targets and option
 * keys sorted, files already sorted by `planRecord`, two-space indentation and
 * a trailing newline, so identical runs produce identical bytes.
 */
import type { JsonArray, JsonValue } from '../json.types'
import type { ManifestDocument } from './manifest.types'

/**
 * Narrow a JSON value to an array.
 * @param value - JSON value.
 * @returns Whether it is an array.
 */
const isJsonArray = (value: JsonValue): value is JsonArray =>
  Array.isArray(value)

/**
 * Sort object keys recursively so option records encode identically.
 * @param value - JSON value.
 * @returns The same value with every object's keys in sorted order.
 */
const sortJson = (value: JsonValue): JsonValue => {
  if (isJsonArray(value)) return value.map(sortJson)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, child]) => [key, sortJson(child)]),
  )
}

/**
 * Encode a manifest deterministically.
 * @param manifest - Manifest to encode.
 * @returns Two-space-indented JSON with fixed key order and a trailing newline.
 */
export const encodeManifest = (manifest: ManifestDocument): string => {
  const targets = Object.fromEntries(
    Object.entries(manifest.targets)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([name, target]) => [
        name,
        {
          options: sortJson(target.options),
          ...(target.canonicalSha256 === undefined
            ? {}
            : { canonicalSha256: target.canonicalSha256 }),
          files: target.files,
        },
      ]),
  )
  const { kind, path, url, rawSha256, canonicalSha256 } = manifest.source
  const ordered = {
    manifestVersion: manifest.manifestVersion,
    cli: { name: manifest.cli.name, version: manifest.cli.version },
    ...(manifest.layout === undefined ? {} : { layout: manifest.layout }),
    source: {
      kind,
      ...(path === undefined ? {} : { path }),
      ...(url === undefined ? {} : { url }),
      rawSha256,
      canonicalSha256,
    },
    api: { title: manifest.api.title, version: manifest.api.version },
    targets,
  }
  return `${JSON.stringify(ordered, null, 2)}\n`
}
