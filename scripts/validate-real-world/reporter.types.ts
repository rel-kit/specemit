/** Types for the `Reporter` service. */
import type * as Effect from 'effect/Effect'
import type { RunReport } from './results.types'
import type { ReportFailed } from './validate.errors'

/** Publishes the result of a run. */
export interface ReporterShape {
  /**
   * Write the report files and print the summary.
   * @param report - The finished run.
   * @returns Nothing; fails with `ReportFailed` when a file cannot be written.
   * @remarks Writes `<out>/results.json` and `<out>/results.md`, then prints the Markdown summary, or the JSON report under `--json`, on stdout.
   */
  readonly publish: (report: RunReport) => Effect.Effect<void, ReportFailed>
}
