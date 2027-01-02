/**
 * The CLI's expected failures as `Data.TaggedError` classes. Services fail with
 * these; `exit-codes.ts` maps each tag to one exit status (0, 1, 2, 3, 130) and
 * a printable `FailureReport`. Every message getter is built only from paths,
 * codes and redacted source labels, so no error can echo a header value.
 */
import * as Data from 'effect/Data'
import type { SourceLabel, SpecDiagnostic } from './errors.types'
export type { CliFailure } from './errors.types'

/** A required answer was missing and prompting is not allowed (exit 2). */
export class MissingAnswer extends Data.TaggedError('Cli.MissingAnswer')<{
  /** Question that could not be asked, such as "specification location". */
  readonly prompt: string
  /** Flag or argument that supplies the answer, such as `<spec>` or `--out`. */
  readonly flag: string
  /** Configuration key that supplies it, when the config file can. */
  readonly configKey?: string | undefined
}> {
  override get message(): string {
    const config =
      this.configKey === undefined
        ? ''
        : ` or set "${this.configKey}" in specemit.config.ts`
    return `Missing ${this.prompt}: pass ${this.flag}${config}.`
  }
}

/** The command line was valid syntax but its values cannot be used (exit 2). */
export class UsageError extends Data.TaggedError('Cli.UsageError')<{
  /** Explanation naming the offending flag or value. */
  readonly detail: string
}> {
  override get message(): string {
    return this.detail
  }
}

/** The user cancelled an interactive prompt (exit 130). */
export class PromptCancelled extends Data.TaggedError('Cli.PromptCancelled')<{
  /** Identifier of the prompt that was cancelled. */
  readonly prompt: string
}> {
  override get message(): string {
    return 'Cancelled.'
  }
}

/** The terminal prompt library failed outside a cancellation (exit 1). */
export class PromptFailed extends Data.TaggedError('Cli.PromptFailed')<{
  /** Identifier of the prompt that failed. */
  readonly prompt: string
  /** Normalized failure from the prompt library; it never contains typed answers. */
  readonly cause: Error
}> {
  override get message(): string {
    return `The "${this.prompt}" prompt failed: ${this.cause.message}`
  }
}

/** The configuration file cannot be loaded or does not match the schema (exit 2). */
export class ConfigInvalid extends Data.TaggedError('Cli.ConfigInvalid')<{
  /** Path of the configuration file, as given or discovered. */
  readonly path: string
  /** Offending key in dotted form, such as `openapi.format`, or `(file)` for load errors. */
  readonly key: string
  /** Schema or loader explanation. */
  readonly detail: string
}> {
  override get message(): string {
    return `Invalid configuration ${this.path} at "${this.key}": ${this.detail}`
  }
}

/** The specification could not be read: missing file, HTTP failure or timeout (exit 3). */
export class SpecUnreachable extends Data.TaggedError('Cli.SpecUnreachable')<{
  /** Redacted source label; URLs carry no query string or credentials. */
  readonly source: SourceLabel
  /** Why reading failed, without header values. */
  readonly reason: string
  /** HTTP status when the server answered. */
  readonly status?: number | undefined
}> {
  override get message(): string {
    return `Cannot read ${this.source.display}: ${this.reason}`
  }
}

/** The specification was read but is not a supported or valid document (exit 3). */
export class SpecInvalid extends Data.TaggedError('Cli.SpecInvalid')<{
  /** Redacted source label. */
  readonly source: SourceLabel
  /** Stable code, usually the generator's diagnostic code. */
  readonly code: string
  /** Explanation of the first problem. */
  readonly detail: string
  /** Every diagnostic the canonical pipeline reported. */
  readonly diagnostics: ReadonlyArray<SpecDiagnostic>
}> {
  override get message(): string {
    return `${this.source.display} is not a usable specification (${this.code}): ${this.detail}`
  }
}

/** The existing `specemit.manifest.json` cannot be decoded or has an unknown version (exit 2). */
export class ManifestInvalid extends Data.TaggedError('Cli.ManifestInvalid')<{
  /** Manifest path relative to the working directory. */
  readonly path: string
  /** Decoder or version explanation. */
  readonly detail: string
}> {
  override get message(): string {
    return `Cannot use ${this.path}: ${this.detail}`
  }
}

/** A target folder holds files the manifest does not list, so nothing was written (exit 2). */
export class OutputConflict extends Data.TaggedError('Cli.OutputConflict')<{
  /** Unowned files, relative to the output folder and sorted. */
  readonly files: ReadonlyArray<string>
  /** Whether `--force` cannot help, because a `package.json` belongs to another package. */
  readonly final?: boolean | undefined
}> {
  override get message(): string {
    const listed = this.files.slice(0, 10).join(', ')
    const more =
      this.files.length > 10 ? ` and ${this.files.length - 10} more` : ''
    return `Refusing to overwrite files Specemit did not create: ${listed}${more}. ${this.final ? 'Move them or choose another folder.' : 'Move them or pass --force.'}`
  }
}

/** Writing, moving or deleting output failed after planning (exit 1). */
export class OutputWriteFailed extends Data.TaggedError(
  'Cli.OutputWriteFailed',
)<{
  /** Path that failed, relative to the working directory. */
  readonly path: string
  /** Platform explanation. */
  readonly detail: string
  /** Files of the same commit that were already written or deleted, relative to the working directory in the monorepo layout; absent when the failed step writes one file. */
  readonly changed?: ReadonlyArray<string> | undefined
}> {
  override get message(): string {
    return `Could not write ${this.path}: ${this.detail}`
  }
}

/** The package manager is missing or its install failed after every file was written (exit 1). */
export class InstallFailed extends Data.TaggedError('Cli.InstallFailed')<{
  /** Command to run again, such as `bun install`. */
  readonly command: string
  /** Why it failed: the platform's explanation or the exit code. */
  readonly detail: string
}> {
  override get message(): string {
    return `\`${this.command}\` failed: ${this.detail}. The files are written; run \`${this.command}\` again when that is fixed.`
  }
}

/** A target failed after the input was accepted (exit 1). */
export class TargetFailed extends Data.TaggedError('Cli.TargetFailed')<{
  /** Target name, such as `openapi` or `sdk`. */
  readonly target: string
  /** Generator phase that failed. */
  readonly phase: string
  /** Generator explanation. */
  readonly detail: string
  /** Generator diagnostics, if any. */
  readonly diagnostics: ReadonlyArray<SpecDiagnostic>
}> {
  override get message(): string {
    return `The ${this.target} target failed during ${this.phase}: ${this.detail}`
  }
}

/** The MCP HTTP server or the preview server could not start or stopped with an error (exit 1). */
export class ServeFailed extends Data.TaggedError('Cli.ServeFailed')<{
  /** Host the server tried to bind. */
  readonly host: string
  /** Port the server tried to bind; `0` asks the system for a free port. */
  readonly port: number
  /** Platform explanation, such as "address already in use". */
  readonly detail: string
}> {
  override get message(): string {
    return `Cannot serve on ${this.host}:${this.port}: ${this.detail}`
  }
}

/** The preview could not start or lost its page (exit 1). */
export class PreviewFailed extends Data.TaggedError('Cli.PreviewFailed')<{
  /** What went wrong and how to fix it. */
  readonly detail: string
}> {
  override get message(): string {
    return `The preview failed: ${this.detail}`
  }
}
