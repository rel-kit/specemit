/**
 * Expected failures of the generated-output formatter. `FormatFailed`:
 * Prettier could not parse or print a file, or its output never settled.
 * `CodeFormatter.formatSource` fails with it; `CodeFormatter.formatFiles`
 * recovers from it per file (the generated contents are kept and the failure
 * is listed in the `FormatReport`), so it never ends a generation.
 * `FormatWorkerStopped` stays inside the formatter: a worker thread could not
 * start or exited, and the file is formatted on the calling thread instead.
 */
import * as Data from 'effect/Data'

/** Prettier rejected one generated file. */
export class FormatFailed extends Data.TaggedError('Specemit.FormatFailed')<{
  /** Path of the file as planned, relative to the output folder; safe to print. */
  readonly path: string
  /** First line of Prettier's message, usually the syntax error and its `(line:column)`; it may quote a few characters of generated source, never credentials. */
  readonly detail: string
  /** The error Prettier threw, normalized to an `Error` at the adapter boundary. */
  readonly cause: Error
}> {
  override get message(): string {
    return `Could not format ${this.path}: ${this.detail}`
  }
}

/** A formatting worker thread is not available for a job. */
export class FormatWorkerStopped extends Data.TaggedError(
  'Specemit.FormatWorkerStopped',
)<{
  /** Why: the constructor's error message, or that the thread exited; never file contents. */
  readonly reason: string
}> {
  override get message(): string {
    return `Formatting worker unavailable: ${this.reason}`
  }
}
