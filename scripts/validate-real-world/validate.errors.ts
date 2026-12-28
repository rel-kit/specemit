/**
 * The real-world validation's expected failures as `Data.TaggedError`
 * classes. They cover what stops a run before or after the steps: bad flags, a
 * bad manifest, a CLI that is not built, an input that cannot be obtained and
 * a report that cannot be written. A failing CLI step is not an error here:
 * it is recorded as data in the report, and `ValidationFailed` is raised once
 * at the end so the process exits non-zero. No payload carries secrets; URLs
 * are the public addresses from the checked-in manifest.
 */
import * as Data from 'effect/Data'

/** A command-line flag was unknown, lacked its value or had a bad value. */
export class FlagsInvalid extends Data.TaggedError('RealWorld.FlagsInvalid')<{
  /** The flag as typed, such as `--timeout`. */
  readonly flag: string
  /** What was wrong with it, ready to print. */
  readonly detail: string
}> {
  override get message(): string {
    return `${this.flag}: ${this.detail}\nRun with --help for the flags.`
  }
}

/** `corpus.json` did not decode or repeats a name. */
export class CorpusInvalid extends Data.TaggedError('RealWorld.CorpusInvalid')<{
  /** The schema issue or the duplicated names. */
  readonly detail: string
}> {
  override get message(): string {
    return `scripts/validate-real-world/corpus.json is invalid: ${this.detail}`
  }
}

/** The flags selected no corpus entry, so there is nothing to validate. */
export class NothingSelected extends Data.TaggedError(
  'RealWorld.NothingSelected',
)<{
  /** The filters in effect, for the message. */
  readonly filter: string
}> {
  override get message(): string {
    return `No corpus entry matches ${this.filter}.`
  }
}

/** The built CLI is missing; the run stops before any step. */
export class CliNotBuilt extends Data.TaggedError('RealWorld.CliNotBuilt')<{
  /** Absolute path where `bin.js` was expected. */
  readonly path: string
}> {
  override get message(): string {
    return `The CLI is not built: ${this.path} does not exist.\nBuild it first: cd packages/cli && bun run build`
  }
}

/** An entry's input could not be downloaded, or is not cached under `--offline`. */
export class InputUnavailable extends Data.TaggedError(
  'RealWorld.InputUnavailable',
)<{
  /** The corpus entry's name. */
  readonly entry: string
  /** The public address it is downloaded from. */
  readonly url: string
  /** The HTTP, network or file-system reason. */
  readonly detail: string
}> {
  override get message(): string {
    return `No input for ${this.entry} (${this.url}): ${this.detail}`
  }
}

/** A result file or folder could not be written. */
export class ReportFailed extends Data.TaggedError('RealWorld.ReportFailed')<{
  /** The path being written. */
  readonly path: string
  /** The file-system reason. */
  readonly detail: string
}> {
  override get message(): string {
    return `Could not write ${this.path}: ${this.detail}`
  }
}

/** The run finished and at least one executed step did not pass. */
export class ValidationFailed extends Data.TaggedError(
  'RealWorld.ValidationFailed',
)<{
  /** Number of failed steps, inputs and smoke calls. */
  readonly failed: number
  /** Where the full report was written. */
  readonly report: string
}> {
  override get message(): string {
    return `${this.failed} check(s) failed. See ${this.report}`
  }
}
