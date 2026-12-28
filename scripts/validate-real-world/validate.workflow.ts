/**
 * The real-world validation, top to bottom: decode the corpus, apply the
 * flags, validate each selected entry in corpus order, build the report and
 * publish it. Entries run one at a time because each runs CLI processes that
 * must not overlap. The workflow fails only for problems that leave no
 * meaningful result (a bad manifest, nothing selected, an unwritable report);
 * failing steps are in the returned report, and the caller turns its
 * `exitCode` into the process status.
 */
import * as DateTime from 'effect/DateTime'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import { loadCorpus, selectEntries } from './corpus'
import { runEntry } from './entry'
import { buildReport } from './report.build'
import { Reporter } from './reporter.service'
import { RunSettings } from './run-settings.service'

/**
 * Run the validation the flags describe.
 * @returns The published report; fails with `CorpusInvalid`, `NothingSelected` or `ReportFailed`. Needs `RunSettings`, `InputStore`, `SpecemitCli`, `SmokeCaller`, `Reporter` and `FileSystem`.
 */
export const validateRealWorld = Effect.fn('validateRealWorld')(function* () {
  const settings = yield* RunSettings
  const reporter = yield* Reporter
  const corpus = yield* loadCorpus()
  const selected = yield* selectEntries(corpus, settings.flags)
  const startedAt = DateTime.formatIso(yield* DateTime.now)
  yield* Effect.logInfo('validation started').pipe(
    Effect.annotateLogs({ entries: selected.length, out: settings.outDir }),
  )
  // Sequential by requirement: an entry's CLI processes must not overlap another's.
  const [elapsed, entries] = yield* Effect.timed(
    Effect.forEach(selected, (entry) => runEntry(entry), { concurrency: 1 }),
  )
  const report = buildReport(
    {
      startedAt,
      durationMs: Math.round(Duration.toMillis(elapsed)),
      cli: settings.cliBin,
      outDir: settings.outDir,
    },
    entries,
  )
  yield* reporter.publish(report)
  return report
})
