/**
 * Formats the files of a generated Scalar reference before
 * `generateScalarReference` (`scalar.ts`) verifies and hashes them, so the
 * verifier and the manifest digests see the bytes that are written.
 *
 * Two files are returned byte for byte: `scalar.js`, the pinned third-party
 * browser bundle (minified, 3.7 MB), and `openapi.json`, the normalized
 * document, whose bytes are what the contract's `canonicalSha256` identifies.
 * Everything else goes through the ambient `CodeFormatter`, which a caller
 * replaces with `CodeFormatter.disabled` to turn formatting off. The
 * project's own `manifest.json` lists the digests of the formatted files, so
 * it is formatted afterwards, on its own. Neither pass can fail: a file the
 * formatter rejects keeps its contents and is listed in the report.
 */
import * as Effect from 'effect/Effect'
import { CodeFormatter } from '@specemit/sdk-generator-shared/formatting/code-formatter.service'
import { mergeFormatReports } from '@specemit/sdk-generator-shared/formatting/code-formatter.report'
import type {
  FormatReport,
  FormattableFile,
} from '@specemit/sdk-generator-shared/formatting/code-formatter.types'

/** Files written byte for byte, never formatted. */
const verbatimFiles: ReadonlySet<string> = new Set([
  'scalar.js',
  'openapi.json',
])

/**
 * Format the planned files of a Scalar reference.
 * @typeParam F - File shape of the caller; extra fields are kept.
 * @param planned - Files of the project in output order, paths relative to the project root.
 * @returns A lazy pass yielding a new array of the files in the same order, formatted where possible, and the formatting report.
 */
export const formatScalarProject = Effect.fn('scalar.format')(function* <
  F extends FormattableFile,
>(planned: ReadonlyArray<F>) {
  const formatter = yield* CodeFormatter
  const formatted = yield* formatter.formatFiles(planned, {
    keep: verbatimFiles,
  })
  return { files: [...formatted.files], formatting: formatted.report }
})

/**
 * Format the project's `manifest.json` once the other files are hashed.
 * @param content - The manifest as serialized.
 * @param formatting - Report of the pass over the other files.
 * @returns A lazy pass yielding the manifest file, formatted when possible, and the report of both passes.
 */
export const formatScalarManifest = Effect.fn('scalar.formatManifest')(
  function* (content: string, formatting: FormatReport) {
    const formatter = yield* CodeFormatter
    const generated = { path: 'manifest.json', content }
    const formatted = yield* formatter.formatFiles([generated])
    return {
      file: formatted.files[0] ?? generated,
      formatting: mergeFormatReports(formatting, formatted.report),
    }
  },
)
