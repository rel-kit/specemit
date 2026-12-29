/**
 * The per-file rules of `formatFiles`: whether a planned file is formatted
 * at all (type, size limit, caller's `keep` set), what happened to it once
 * the batch's runner has had it, and how the outcomes of a batch add up to
 * the `FormatReport`. The typed `FormatFailed` of a file is recovered here
 * and logged as a warning, so one file never fails the batch; defects and
 * interruption pass through.
 */
import * as Effect from 'effect/Effect'
import { isFormattedPath, maxFormatCharacters } from './code-formatter.config'
import type {
  FileOutcome,
  FormatFilesOptions,
  FormatReport,
  FormatRunner,
  FormattableFile,
} from './code-formatter.types'

/**
 * What to do with one planned file.
 * @param file - Planned file.
 * @param options - Paths to pass through.
 * @returns `Untouched` for binary contents, unformatted types and kept paths, `TooLarge` over the size limit, otherwise `Format`.
 */
export const decide = (
  file: FormattableFile,
  options: FormatFilesOptions,
): 'Untouched' | 'TooLarge' | 'Format' => {
  const kept = options.keep?.has(file.path) === true
  if (kept || typeof file.content !== 'string' || !isFormattedPath(file.path))
    return 'Untouched'
  return file.content.length > maxFormatCharacters ? 'TooLarge' : 'Format'
}

/**
 * Format one planned file, recovering from a formatter failure.
 * @typeParam F - The caller's file type.
 * @param file - Planned file.
 * @param options - Paths to pass through.
 * @param run - Runner chosen for the batch.
 * @returns A lazy Effect that never fails, yielding what happened to the file.
 */
export const formatFile = <F extends FormattableFile>(
  file: F,
  options: FormatFilesOptions,
  run: FormatRunner,
): Effect.Effect<FileOutcome<F>> => {
  const { content, path } = file
  const decision = decide(file, options)
  if (decision !== 'Format') return Effect.succeed({ _tag: decision, file })
  // `decide` answers `Format` only for string contents; this check exists to narrow the type.
  if (typeof content !== 'string')
    return Effect.succeed({ _tag: 'Untouched', file })
  return run(path, content).pipe(
    Effect.map(
      (formatted): FileOutcome<F> => ({
        _tag: 'Formatted',
        file: { ...file, content: formatted },
      }),
    ),
    // Only the expected formatter failure is recovered; defects and interruption pass through.
    Effect.catchTag('Specemit.FormatFailed', (error) =>
      Effect.logWarning('Generated file kept unformatted').pipe(
        Effect.annotateLogs({ path, detail: error.detail }),
        Effect.as<FileOutcome<F>>({
          _tag: 'Failed',
          file,
          failure: { path, message: error.detail },
        }),
      ),
    ),
  )
}

/**
 * Count the per-file outcomes of one call.
 * @typeParam F - The caller's file type.
 * @param outcomes - Outcomes in input order.
 * @param workers - Worker threads the batch was formatted on.
 * @returns The report with paths in input order.
 */
export const reportOf = <F extends FormattableFile>(
  outcomes: ReadonlyArray<FileOutcome<F>>,
  workers: number,
): FormatReport => ({
  formatted: outcomes.filter((outcome) => outcome._tag === 'Formatted').length,
  untouched: outcomes.filter((outcome) => outcome._tag === 'Untouched').length,
  skippedBySize: outcomes.flatMap((outcome) =>
    outcome._tag === 'TooLarge' ? [outcome.file.path] : [],
  ),
  failures: outcomes.flatMap((outcome) =>
    outcome._tag === 'Failed' ? [outcome.failure] : [],
  ),
  maxCharacters: maxFormatCharacters,
  workers,
})
