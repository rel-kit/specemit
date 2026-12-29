/**
 * Turns a `FormatReport` into the diagnostics a run prints: one `info` entry
 * that counts the files left unformatted because of their size, and one
 * `warning` per file Prettier could not parse. The shape is the common subset
 * of the generators' `ArtifactDiagnostic` and the CLI's `SpecDiagnostic`, so
 * both can carry it. Pure functions.
 */
import type { FormatReport } from './code-formatter.types'
import type { FormatDiagnostic } from './code-formatter.report.types'
export type { FormatDiagnostic } from './code-formatter.report.types'

/** Code of the diagnostic that counts files skipped because of their size. */
export const formatSkippedCode = 'FORMAT_SKIPPED_LARGE'

/** Code of the diagnostic for a file the formatter could not parse. */
export const formatFailedCode = 'FORMAT_FAILED'

/** Skipped paths named in the message before the rest is counted. */
const listedPaths = 5

/**
 * The size limit in words.
 * @param characters - Limit in characters.
 * @returns The count with thousands separators and its unit, such as `2,000,000 characters`.
 */
const limitText = (characters: number): string =>
  `${characters.toLocaleString('en-US')} characters`

/**
 * Build the diagnostics of one formatting pass.
 * @param report - Report of `CodeFormatter.formatFiles`.
 * @param folder - Target folder prefixed to every path, such as `sdk`; omit for paths that are already complete.
 * @returns No entries when every file was formatted; otherwise one `info` entry for all size skips, then one `warning` per failed file in file order.
 */
export const formatDiagnostics = (
  report: FormatReport,
  folder?: string,
): ReadonlyArray<FormatDiagnostic> => {
  const located = (path: string) =>
    folder === undefined ? path : `${folder}/${path}`
  const skipped = report.skippedBySize
  const hidden = skipped.length - listedPaths
  const names = skipped.slice(0, listedPaths).map(located).join(', ')
  const more = hidden > 0 ? ` and ${hidden} more` : ''
  const sizeNote: ReadonlyArray<FormatDiagnostic> =
    skipped.length === 0
      ? []
      : [
          {
            code: formatSkippedCode,
            severity: 'info',
            message: `Left ${skipped.length} generated ${skipped.length === 1 ? 'file' : 'files'} unformatted because each is longer than ${limitText(report.maxCharacters)}: ${names}${more}.`,
          },
        ]
  return [
    ...sizeNote,
    ...report.failures.map(
      (failure): FormatDiagnostic => ({
        code: formatFailedCode,
        severity: 'warning',
        message: `Kept ${located(failure.path)} as generated: Prettier could not format it (${failure.message}).`,
      }),
    ),
  ]
}

/**
 * Combine the reports of two formatting passes over different files.
 * @param first - Report of the earlier pass.
 * @param second - Report of the later pass.
 * @returns One report with the counts added and the skipped and failed files of both, the earlier pass first.
 */
export const mergeFormatReports = (
  first: FormatReport,
  second: FormatReport,
): FormatReport => ({
  formatted: first.formatted + second.formatted,
  untouched: first.untouched + second.untouched,
  skippedBySize: [...first.skippedBySize, ...second.skippedBySize],
  failures: [...first.failures, ...second.failures],
  maxCharacters: Math.max(first.maxCharacters, second.maxCharacters),
  workers: Math.max(first.workers, second.workers),
})
