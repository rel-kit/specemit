/**
 * Formats the text of `specemit.manifest.json` before `OutputWriter` writes
 * it, with the same `CodeFormatter` every generated file goes through, so the
 * whole output folder is in one style (a short array such as an MCP `tags`
 * option is written on one line). `encodeManifest` stays the canonical
 * encoding the writer compares manifests by; this only changes the layout of
 * what is written, and the file decodes to the same document.
 *
 * The run's formatter is read from the calling fiber, so `--no-format` and
 * `format: false` leave the manifest as encoded. It cannot fail: a manifest
 * over the formatter's size limit, or one the formatter rejects, is written
 * as encoded and reported with the same `FORMAT_SKIPPED_LARGE` and
 * `FORMAT_FAILED` diagnostics the targets use.
 */
import * as Effect from 'effect/Effect'
import { formatDiagnostics } from '@specemit/sdk-generator-shared/formatting/code-formatter.report'
import { CodeFormatter } from '@specemit/sdk-generator-shared/formatting/code-formatter.service'
import type { SpecDiagnostic } from '../errors.types'
import { manifestFileName } from './manifest'

/**
 * Lay out an encoded manifest for writing.
 * @param encoded - Text from `encodeManifest`.
 * @returns A lazy pass yielding the text to write (`encoded` itself when formatting is off, the text is too large or the formatter rejects it) and the diagnostics of the pass, empty when the manifest was formatted.
 */
export const formatManifestText = Effect.fn('Manifest.format')(function* (
  encoded: string,
) {
  const formatter = yield* CodeFormatter
  const { files, report } = yield* formatter.formatFiles([
    { path: manifestFileName, content: encoded },
  ])
  const content = files[0]?.content
  const diagnostics: ReadonlyArray<SpecDiagnostic> = formatDiagnostics(report)
  return { text: typeof content === 'string' ? content : encoded, diagnostics }
})
