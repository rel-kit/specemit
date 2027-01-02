/**
 * The single mapping from a run's outcome to the CLI exit status and printable
 * failure report: 0 success, 1 generation or write failure, 2 usage and
 * configuration errors, 3 unreachable or invalid input, 130 cancellation or
 * interruption. `main.ts` calls `outcomeReport` once per run; nothing else
 * decides exit codes. Reports reuse each error's message, which never carries
 * header values, and defects are summarized without their stack.
 */
import * as Cause from 'effect/Cause'
import * as Exit from 'effect/Exit'
import * as Match from 'effect/Match'
import * as Result from 'effect/Result'
import type * as CliError from 'effect/cli/CliError'
import type {
  CliFailure,
  ExitCode,
  FailureReport,
  RunFailure,
  SpecDiagnostic,
} from './errors.types'

/**
 * Build a report for one failure.
 * @param tag - Stable error tag.
 * @param phase - Pipeline phase that failed.
 * @param exitCode - Exit status for this failure.
 * @param message - User-facing explanation.
 * @param diagnostics - Specification diagnostics, empty by default.
 * @returns The report printed by the `Reporter`.
 */
const report = (
  tag: string,
  phase: string,
  exitCode: ExitCode,
  message: string,
  diagnostics: ReadonlyArray<SpecDiagnostic> = [],
): FailureReport => ({ tag, phase, exitCode, message, diagnostics })

/**
 * Report an `effect/cli` failure. Help requested without errors exits 0; any
 * parse or validation error is a usage error (exit 2). The parser already
 * printed its own details and usage, so the message is short.
 * @param error - Parse or help failure raised by `Command.runWith`.
 * @returns The usage report.
 */
const cliErrorReport = (error: CliError.CliError): FailureReport => {
  if (error._tag === 'ShowHelp' && error.errors.length === 0)
    return report('ShowHelp', 'usage', 0, '')
  return report(error._tag, 'usage', 2, error.message)
}

/** Exhaustive translation of the CLI's own failures. */
const cliFailureReport = Match.type<CliFailure>().pipe(
  Match.tagsExhaustive({
    'Cli.MissingAnswer': (e) => report(e._tag, 'usage', 2, e.message),
    'Cli.UsageError': (e) => report(e._tag, 'usage', 2, e.message),
    'Cli.PromptCancelled': (e) => report(e._tag, 'prompt', 130, e.message),
    'Cli.PromptFailed': (e) => report(e._tag, 'prompt', 1, e.message),
    'Cli.ConfigInvalid': (e) => report(e._tag, 'config', 2, e.message),
    'Cli.SpecUnreachable': (e) => report(e._tag, 'input', 3, e.message),
    'Cli.SpecInvalid': (e) =>
      report(e._tag, 'input', 3, e.message, e.diagnostics),
    'Cli.ManifestInvalid': (e) => report(e._tag, 'output', 2, e.message),
    'Cli.OutputConflict': (e) => report(e._tag, 'output', 2, e.message),
    'Cli.OutputWriteFailed': (e) => report(e._tag, 'output', 1, e.message),
    'Cli.InstallFailed': (e) => report(e._tag, 'install', 1, e.message),
    'Cli.TargetFailed': (e) =>
      report(e._tag, e.phase, 1, e.message, e.diagnostics),
    'Cli.ServeFailed': (e) => report(e._tag, 'serve', 1, e.message),
    'Cli.PreviewFailed': (e) => report(e._tag, 'preview', 1, e.message),
  }),
)

/**
 * Tell the CLI's own failures apart from `effect/cli` errors by tag prefix.
 * @param error - Any run failure.
 * @returns Whether it is one of the classes in `errors.ts`.
 */
const isCliFailure = (error: RunFailure): error is CliFailure =>
  error._tag.startsWith('Cli.')

/**
 * Translate a failed run's cause into its report.
 * @param cause - Complete failure cause of the run.
 * @returns 130 for interruption, the mapped report for an expected failure, and exit 1 for defects.
 */
const causeReport = (cause: Cause.Cause<RunFailure>): FailureReport => {
  if (Cause.hasInterruptsOnly(cause))
    return report('Interrupted', 'run', 130, 'Interrupted.')
  const failure = Cause.findError(cause)
  if (Result.isSuccess(failure)) {
    const error = failure.success
    return isCliFailure(error) ? cliFailureReport(error) : cliErrorReport(error)
  }
  const defect = Cause.squash(cause)
  const detail = defect instanceof Error ? defect.message : String(defect)
  return report('Defect', 'internal', 1, `Unexpected failure: ${detail}`)
}

/**
 * Decide the exit status and failure report for a finished run.
 * @param exit - The run's outcome.
 * @returns `undefined` on success (exit 0), otherwise the report whose `exitCode` the process uses.
 */
export const outcomeReport = (
  exit: Exit.Exit<void, RunFailure>,
): FailureReport | undefined =>
  Exit.isSuccess(exit) ? undefined : causeReport(exit.cause)
