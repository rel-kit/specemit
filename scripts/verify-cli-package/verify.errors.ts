/**
 * The package verification's expected failures as `Data.TaggedError` classes.
 * Each names what failed and carries enough output to diagnose it without a
 * rerun; none carries environment values. `CheckFailed` is the one the
 * workflow reports: every other failure is wrapped into it by `step`, so the
 * message always begins with the first check that did not pass.
 */
import * as Data from 'effect/Data'

/** A child command could not start, ran past its deadline or exited non-zero. */
export class CommandFailed extends Data.TaggedError('Verify.CommandFailed')<{
  /** The command line as run, executable first. */
  readonly command: string
  /** Why it failed: an exit status, a start error or a timeout. */
  readonly reason: string
  /** The last lines of combined output, for diagnosis. */
  readonly output: string
}> {
  override get message(): string {
    return `${this.command} failed: ${this.reason}\n${this.output}`
  }
}

/** A file or folder could not be read, written or compared. */
export class OutputFailed extends Data.TaggedError('Verify.OutputFailed')<{
  /** The path involved. */
  readonly path: string
  /** What failed. */
  readonly detail: string
}> {
  override get message(): string {
    return `${this.detail}: ${this.path}`
  }
}

/** A verification check found the package or its output wrong. */
export class CheckFailed extends Data.TaggedError('Verify.CheckFailed')<{
  /** The check's name as printed, such as `node petstore-v3: manifest hashes`. */
  readonly check: string
  /** What was wrong, one problem per line. */
  readonly detail: string
}> {
  override get message(): string {
    return `Check failed: ${this.check}\n${this.detail}`
  }
}

/** Every failure a verification step can produce before `step` wraps it. */
export type VerifyError = CommandFailed | OutputFailed | CheckFailed
