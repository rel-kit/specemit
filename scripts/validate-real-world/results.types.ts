/**
 * The data a run produces: one `EntryResult` per corpus entry (its input, its
 * seven CLI steps and its smoke call) collected into a `RunReport`. This is
 * the shape written to `results.json`, rendered to `results.md` and printed by
 * `--json`, so every member is plain JSON. Failures of the CLI are values
 * here, never Effect failures: the run always reaches the report.
 */
import type { Group } from './corpus.types'

/** The CLI steps, in the order they run. */
export type StepName =
  | 'inspect'
  | 'sdk'
  | 'docs'
  | 'scalar'
  | 'postman'
  | 'mcp'
  | 'convert'

/** Why a step failed. */
export interface StepFailure {
  /** The CLI's error tag (`Cli.SpecInvalid`), or `Timeout`, `SpawnFailed`, `NoJsonResult`. */
  readonly tag: string
  /** The first error diagnostic's code, such as `MCP_TOOL_LIMIT`; `null` when there is none. */
  readonly code: string | null
  /** The CLI's message, or the end of stderr when it printed no document. */
  readonly message: string
  /** JSON pointer of the first diagnostic that has one; `null` otherwise. */
  readonly pointer: string | null
}

/** What the CLI's output says about one step, before timing is attached. */
export interface StepVerdict {
  /** `ok` only for an `ok: true` document with exit status 0. */
  readonly status: 'ok' | 'failed'
  /** Number of warning diagnostics in the document. */
  readonly warnings: number
  /** The failure; `null` when the step passed. */
  readonly error: StepFailure | null
}

/** One CLI step of one entry. */
export interface StepResult {
  readonly step: StepName
  /** `skipped` when the entry's input could not be obtained. */
  readonly status: 'ok' | 'failed' | 'skipped'
  /** The process exit status; `null` when it did not run to an exit. */
  readonly exitCode: number | null
  /** Wall-clock time of the step in milliseconds. */
  readonly durationMs: number
  /** Number of warning diagnostics. */
  readonly warnings: number
  /** The failure; `null` unless `status` is `failed`. */
  readonly error: StepFailure | null
  /** The CLI arguments as run, for reproducing the step by hand. */
  readonly args: ReadonlyArray<string>
}

/** Whether an entry's input was obtained. */
export interface InputResult {
  readonly status: 'ok' | 'failed'
  /** The cached file, or the URL for a `fetch: "url"` entry. */
  readonly location: string
  /** Why it failed; `null` when it did not. */
  readonly detail: string | null
}

/** The live call through the generated SDK. */
export interface SmokeResult {
  /** `unavailable` is a remote or network problem and does not fail the run; `skipped` means no call was made. */
  readonly status: 'ok' | 'failed' | 'unavailable' | 'skipped'
  /** Wall-clock time in milliseconds; 0 when skipped. */
  readonly durationMs: number
  /** A short preview of the response, the error, or why it was skipped. */
  readonly detail: string
}

/** Everything recorded for one corpus entry. */
export interface EntryResult {
  readonly name: string
  readonly group: Group
  readonly heavy: boolean
  readonly input: InputResult
  /** All seven steps, in order. */
  readonly steps: ReadonlyArray<StepResult>
  readonly smoke: SmokeResult
}

/** Counts over a whole run. */
export interface RunTotals {
  readonly entries: number
  /** Steps that ran and passed. */
  readonly ok: number
  /** Failed steps, failed inputs and failed smoke calls. */
  readonly failed: number
  /** Steps not run because the input was missing. */
  readonly skipped: number
  /** Smoke calls the remote API could not answer. */
  readonly smokeUnavailable: number
}

/** Facts about a run that do not come from the entries. */
export interface RunMeta {
  /** ISO-8601 time the run began. */
  readonly startedAt: string
  /** Wall-clock time of the whole run in milliseconds. */
  readonly durationMs: number
  /** Absolute path of the CLI that was run. */
  readonly cli: string
  /** Absolute results folder. */
  readonly outDir: string
}

/** The full result of a run: `results.json`. */
export interface RunReport extends RunMeta {
  readonly entries: ReadonlyArray<EntryResult>
  readonly totals: RunTotals
  /** 0 when every executed step passed, otherwise 1. */
  readonly exitCode: 0 | 1
}
