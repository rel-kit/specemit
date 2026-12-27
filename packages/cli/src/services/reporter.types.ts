/**
 * Contracts for the `Reporter` service, which owns everything a command shows
 * the user: progress, the command's result and the failure report. The three
 * implementations (Clack, plain lines, one JSON document) accept the same calls
 * so commands never branch on the output mode.
 */
import type * as Effect from 'effect/Effect'
import type { FailureReport } from '../errors.types'
import type { JsonRecord } from '../json.types'

/** Which presentation a Reporter uses. */
export type ReporterMode = 'interactive' | 'plain' | 'json'

/** What a command produced, in both human and machine-readable form. */
export type CommandResult = {
  /** Command path, such as `inspect` or `convert`. */
  readonly command: string
  /** Lines printed to stdout in plain mode and shown in a note interactively. */
  readonly lines: ReadonlyArray<string>
  /** Value placed under `result` in the `--json` document. */
  readonly data: JsonRecord
}

/** Presentation calls available to commands; none of them fail. */
export type ReporterShape = {
  /** The presentation this instance uses. */
  readonly mode: ReporterMode
  /** Open a session with a title. */
  readonly intro: (title: string) => Effect.Effect<void>
  /** Report a completed step. */
  readonly step: (message: string) => Effect.Effect<void>
  /** Report a recoverable problem. */
  readonly warn: (message: string) => Effect.Effect<void>
  /** Show progress around an effect; the effect's outcome is returned unchanged. */
  readonly task: <A, E, R>(
    label: string,
    effect: Effect.Effect<A, E, R>,
  ) => Effect.Effect<A, E, R>
  /** Record or print the command's result. */
  readonly result: (result: CommandResult) => Effect.Effect<void>
  /** Record or print a failure. */
  readonly failure: (report: FailureReport) => Effect.Effect<void>
  /** Close the session. */
  readonly outro: (message: string) => Effect.Effect<void>
  /** Emit anything held back; the JSON reporter writes its one document here. */
  readonly flush: Effect.Effect<void>
}

/** The single document `--json` writes to stdout. */
export type JsonDocument = {
  /** Whether the command succeeded. */
  readonly ok: boolean
  /** Command path, when a command produced a result. */
  readonly command?: string
  /** The command's machine-readable result. */
  readonly result?: JsonRecord
  /** The failure, when the run failed. */
  readonly error?: FailureReport
}
