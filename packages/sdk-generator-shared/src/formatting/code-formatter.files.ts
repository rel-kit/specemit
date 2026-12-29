/**
 * Formats a list of planned files: picks the runner for the
 * batch (the calling thread for small batches, worker threads for large
 * ones), formats at most `formatConcurrency` files at once and builds the
 * `FormatReport` (per-file rules live in `code-formatter.outcome.ts`). Files
 * are handled one by one and never joined. Batches
 * take turns across the whole process (`code-formatter.limits.ts`), so
 * concurrent calls never add up to more workers. The typed `FormatFailed`
 * of a file is recovered here, so the list as a whole cannot fail; defects
 * and interruption are not caught, and an interrupted call terminates its
 * worker threads through the scope and frees its turn.
 */
import * as Effect from 'effect/Effect'
import { observeOperation } from '../observability'
import { formatConcurrency } from './code-formatter.config'
import { inFormatTurn } from './code-formatter.limits'
import { decide, formatFile, reportOf } from './code-formatter.outcome'
import { makeWorkerRunner, workerCountFor } from './code-formatter.pool'
import { formatSource } from './code-formatter.source'
import type {
  BatchRunner,
  FormatFilesOptions,
  FormatOutcome,
  FormatRunner,
  FormattableFile,
} from './code-formatter.types'

/** The runner of a batch that stays on the calling thread. */
const onCallingThread: BatchRunner = { run: formatSource, workers: 0 }

/**
 * Choose how a batch is formatted.
 * @param files - Planned files.
 * @param options - Paths to pass through.
 * @returns A lazy scoped Effect yielding the worker-thread runner for a large batch, or `formatSource` for a small one or when threads cannot be started (logged as a warning).
 */
const runnerFor = Effect.fn('CodeFormatter.runner')(function* (
  files: ReadonlyArray<FormattableFile>,
  options: FormatFilesOptions,
) {
  const sources = files.flatMap((file) =>
    typeof file.content === 'string' && decide(file, options) === 'Format'
      ? [file.content]
      : [],
  )
  const workers = workerCountFor(sources)
  if (workers === 0) return onCallingThread
  return yield* makeWorkerRunner(workers).pipe(
    Effect.map((run): BatchRunner => ({ run, workers })),
    Effect.tap(() =>
      Effect.logDebug('Formatting on worker threads').pipe(
        Effect.annotateLogs({ workers, files: sources.length }),
      ),
    ),
    Effect.catchTag('Specemit.FormatWorkerStopped', (stopped) =>
      Effect.logWarning(
        'Formatting workers unavailable; formatting on the calling thread',
      ).pipe(
        Effect.annotateLogs({ reason: stopped.reason }),
        Effect.as(onCallingThread),
      ),
    ),
  )
})

/**
 * Format one batch with the runner it was given.
 * @typeParam F - The caller's file type.
 * @param files - Planned files.
 * @param options - Paths to pass through.
 * @param batch - Runner and the number of worker threads behind it.
 * @returns A lazy Effect that never fails, yielding the files in input order and the report.
 */
const formatBatch = <F extends FormattableFile>(
  files: ReadonlyArray<F>,
  options: FormatFilesOptions,
  batch: BatchRunner,
): Effect.Effect<FormatOutcome<F>> =>
  Effect.forEach(files, (file) => formatFile(file, options, batch.run), {
    // Without workers every file is on the calling thread, so they take turns.
    concurrency: batch.workers === 0 ? 1 : formatConcurrency,
  }).pipe(
    Effect.map(
      (outcomes): FormatOutcome<F> => ({
        files: outcomes.map((outcome) => outcome.file),
        report: reportOf(outcomes, batch.workers),
      }),
    ),
    Effect.tap(({ report }) =>
      report.skippedBySize.length === 0
        ? Effect.void
        : Effect.logInfo('Large generated files left unformatted').pipe(
            Effect.annotateLogs({
              files: report.skippedBySize.length,
              maxCharacters: report.maxCharacters,
            }),
          ),
    ),
  )

/**
 * Format planned files on the calling thread with a given formatter.
 * @typeParam F - The caller's file type.
 * @param run - Formats one source text; `formatSource`, or a stand-in built with `formatSourceWith`.
 * @param files - Planned files.
 * @param options - Paths to pass through; none by default.
 * @returns A lazy Effect that never fails, yielding the files in input order and the report. It applies the same per-file rules as `formatFiles` and takes no worker threads.
 */
export const formatFilesWith = <F extends FormattableFile>(
  run: FormatRunner,
  files: ReadonlyArray<F>,
  options: FormatFilesOptions = {},
): Effect.Effect<FormatOutcome<F>> =>
  inFormatTurn(formatBatch(files, options, { run, workers: 0 }))

/**
 * Format planned files with bounded concurrency.
 * @typeParam F - The caller's file type.
 * @param files - Planned files.
 * @param options - Paths to pass through; none by default.
 * @returns A lazy Effect that never fails, yielding the files in input order and the report. It waits for its turn first: one batch is formatted at a time in the whole process.
 */
export const formatFiles = <F extends FormattableFile>(
  files: ReadonlyArray<F>,
  options: FormatFilesOptions = {},
): Effect.Effect<FormatOutcome<F>> =>
  observeOperation(
    'CodeFormatter.formatFiles',
    inFormatTurn(
      Effect.scoped(
        Effect.flatMap(runnerFor(files, options), (batch) =>
          formatBatch(files, options, batch),
        ),
      ),
    ),
    'Debug',
    ({ report }) => ({
      files: files.length,
      formatted: report.formatted,
      skippedBySize: report.skippedBySize.length,
      failed: report.failures.length,
      workers: report.workers,
    }),
  )
