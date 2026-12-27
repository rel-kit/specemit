/**
 * Types for the per-run console capture: one printed line tagged with the
 * console method family it came from, and the capture holding them.
 */
import type * as Console from 'effect/Console'

/** One printed line. */
export type CapturedLine = {
  /** `log` for help and version text; `error` for parse errors, warnings and logs. */
  readonly stream: 'log' | 'error'
  /** Formatted text without its newline. */
  readonly text: string
}

/** The `Console` installed for one run and the lines it collected. */
export type ConsoleCapture = {
  /** Console implementation that records lines. */
  readonly console: Console.Console
  /** Lines in the order they were printed. */
  readonly lines: ReadonlyArray<CapturedLine>
}
