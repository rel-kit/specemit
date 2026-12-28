/**
 * Builds the `RunReport` from the entry results and decides the exit status.
 * The rule lives here and nowhere else: a run passes only when every input
 * was obtained, every executed CLI step is `ok` and no smoke call `failed`.
 * A smoke call that was `unavailable` (the remote API or the network, not the
 * generated code) and anything `skipped` do not fail the run. All functions
 * are pure.
 */
import type {
  EntryResult,
  RunMeta,
  RunReport,
  RunTotals,
} from './results.types'

/**
 * Count the checks of one entry that failed.
 * @param entry - The entry's result.
 * @returns Failed steps, plus one for a failed input and one for a failed smoke call.
 */
const failedIn = (entry: EntryResult): number =>
  entry.steps.filter((step) => step.status === 'failed').length +
  (entry.input.status === 'failed' ? 1 : 0) +
  (entry.smoke.status === 'failed' ? 1 : 0)

/**
 * Count the steps of all entries in one status.
 * @param entries - Every entry's result.
 * @param status - The step status to count.
 * @returns The number of steps in that status.
 */
const stepsIn = (
  entries: ReadonlyArray<EntryResult>,
  status: 'ok' | 'skipped',
): number =>
  entries.reduce(
    (sum, entry) =>
      sum + entry.steps.filter((step) => step.status === status).length,
    0,
  )

/**
 * Total a run.
 * @param entries - Every entry's result.
 * @returns The counts shown in the summary.
 */
export const totalsOf = (entries: ReadonlyArray<EntryResult>): RunTotals => ({
  entries: entries.length,
  ok: stepsIn(entries, 'ok'),
  failed: entries.reduce((sum, entry) => sum + failedIn(entry), 0),
  skipped: stepsIn(entries, 'skipped'),
  smokeUnavailable: entries.filter(
    (entry) => entry.smoke.status === 'unavailable',
  ).length,
})

/**
 * The process exit status for a set of results.
 * @param entries - Every entry's result.
 * @returns 0 when nothing failed, otherwise 1.
 */
export const exitCodeFor = (entries: ReadonlyArray<EntryResult>): 0 | 1 =>
  totalsOf(entries).failed === 0 ? 0 : 1

/**
 * Assemble the report.
 * @param meta - When the run began, how long it took and where it ran.
 * @param entries - Every entry's result, in corpus order.
 * @returns The report written to `results.json`.
 */
export const buildReport = (
  meta: RunMeta,
  entries: ReadonlyArray<EntryResult>,
): RunReport => ({
  ...meta,
  entries,
  totals: totalsOf(entries),
  exitCode: exitCodeFor(entries),
})
