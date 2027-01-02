/**
 * Plain data carried by the CLI's typed errors and failure reports. Errors in
 * `errors.ts` hold these shapes; the exit-code mapping turns any failure into a
 * `FailureReport` that the `Reporter` prints or embeds in the `--json` document.
 * None of these shapes may hold header values or other secrets.
 */
import type * as CliError from 'effect/cli/CliError'
import type {
  ConfigInvalid,
  InstallFailed,
  ManifestInvalid,
  MissingAnswer,
  OutputConflict,
  OutputWriteFailed,
  PromptCancelled,
  PromptFailed,
  PreviewFailed,
  ServeFailed,
  SpecInvalid,
  SpecUnreachable,
  TargetFailed,
  UsageError,
} from './errors'

/** One specification diagnostic, copied from the canonical pipeline without secrets. */
export type SpecDiagnostic = {
  /** Stable diagnostic code from the generator, such as `MALFORMED_SPECIFICATION`. */
  readonly code: string
  /** Severity reported by the generator. */
  readonly severity: 'info' | 'warning' | 'error'
  /** Human-readable explanation. */
  readonly message: string
  /** JSON pointer into the specification, when the generator knows the location. */
  readonly pointer?: string | undefined
  /** Operation the diagnostic is about, when it concerns a single one. */
  readonly operationId?: string | undefined
}

/** Where the specification came from, safe to print and to record in the manifest. */
export type SourceLabel = {
  /** Input kind selected from the reference the user supplied. */
  readonly kind: 'file' | 'url' | 'stdin'
  /** Display form: a path, a URL without query string or credentials, or `stdin`. */
  readonly display: string
}

/** The CLI's exit statuses (`specs/specemit-cli` "Stable exit codes"). */
export type ExitCode = 0 | 1 | 2 | 3 | 130

/** A failure translated for printing: the phase, message and diagnostics, never secrets. */
export type FailureReport = {
  /** Error tag, stable for machine readers of `--json`. */
  readonly tag: string
  /** Pipeline phase that failed, such as `usage`, `input`, `config` or `output`. */
  readonly phase: string
  /** One-line explanation for the user. */
  readonly message: string
  /** Exit status the process will end with. */
  readonly exitCode: ExitCode
  /** Specification diagnostics, empty when the failure is not about the document. */
  readonly diagnostics: ReadonlyArray<SpecDiagnostic>
}

/** Every expected CLI failure; `exit-codes.ts` maps each one to an exit status. */
export type CliFailure =
  | MissingAnswer
  | UsageError
  | PromptCancelled
  | PromptFailed
  | ConfigInvalid
  | SpecUnreachable
  | SpecInvalid
  | ManifestInvalid
  | OutputConflict
  | OutputWriteFailed
  | InstallFailed
  | TargetFailed
  | ServeFailed
  | PreviewFailed

/** Failures a run can end with: the CLI's own errors plus `effect/cli` parse and help errors. */
export type RunFailure = CliFailure | CliError.CliError
