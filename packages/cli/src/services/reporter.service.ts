/**
 * The `Reporter` service: the only way commands show progress, results and
 * failures. `Reporter.interactive` uses Clack in a terminal, `Reporter.plain`
 * writes progress to stderr and results to stdout, and `Reporter.json` writes
 * progress to stderr and exactly one JSON document to stdout at `flush`. The
 * plain and JSON Layers capture the platform `Stdio` when built; `main.ts`
 * picks one Layer per run and calls `flush` once at the end.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import type * as Stdio from 'effect/Stdio'
import { clackReporter } from './reporter.clack'
import { makeJsonReporter, makePlainReporter } from './reporter.stream'
import type { ReporterShape } from './reporter.types'
export type * from './reporter.types'

/** Shows what a command is doing and what it produced; see `ReporterShape`. */
export class Reporter extends Context.Service<Reporter, ReporterShape>()(
  'specemit/cli/Reporter',
  { make: Effect.succeed(clackReporter) },
) {
  /** Clack intro, spinners, notes and outro for terminals. */
  static readonly interactive: Layer.Layer<Reporter> = Layer.effect(
    this,
    this.make,
  )

  /** Progress on stderr, results on stdout, for pipes and CI. */
  static readonly plain: Layer.Layer<Reporter, never, Stdio.Stdio> =
    Layer.effect(this, makePlainReporter)

  /** Progress on stderr and one JSON document on stdout, for `--json`. */
  static readonly json: Layer.Layer<Reporter, never, Stdio.Stdio> =
    Layer.effect(this, makeJsonReporter)
}
