/**
 * Outcome helpers of the `SpecemitCli` service: the verdict for a CLI process
 * that never produced an exit status (it could not start or passed its
 * deadline) and the structured log line written for every finished step.
 * They are separate from the service so the timeout classification and the
 * log fields can be read, and tested, on their own.
 */
import * as Effect from 'effect/Effect'
import type { CommandFailed } from '../verify-cli-package/verify.errors'
import type { StepFailure, StepResult, StepVerdict } from './results.types'

/** The `reason` the shared `CommandRunner` gives a command that passed its deadline. */
const timedOutReason = 'timed out'

/**
 * Tell a deadline from a start failure.
 * @param error - The shared runner's failure.
 * @returns Whether the command was stopped for passing its time limit.
 * @remarks The runner reports both through one error class; its `reason` text is the only discriminator it offers.
 */
export const isTimeout = (error: CommandFailed): boolean =>
  error.reason === timedOutReason

/**
 * The outcome of a CLI process that did not run to an exit.
 * @param error - The runner's failure; its `reason` tells a timeout from a start error.
 * @param timeoutSeconds - The step's time limit, for the message.
 * @returns A failed verdict tagged `Timeout` or `SpawnFailed`, with no exit status.
 */
export const failedToRun = (
  error: CommandFailed,
  timeoutSeconds: number,
): { readonly exitCode: null; readonly verdict: StepVerdict } => {
  const failure: StepFailure = isTimeout(error)
    ? {
        tag: 'Timeout',
        code: 'STEP_TIMEOUT',
        message: `timed out after ${timeoutSeconds} s; the process group was killed`,
        pointer: null,
      }
    : { tag: 'SpawnFailed', code: null, message: error.reason, pointer: null }
  return {
    exitCode: null,
    verdict: { status: 'failed', warnings: 0, error: failure },
  }
}

/**
 * Log a finished step: Info when it passed, Warn with the failure when it did not.
 * @param entry - The corpus entry's name.
 * @param result - The step's result.
 * @returns Nothing.
 */
export const logStep = (entry: string, result: StepResult) => {
  const fields = {
    entry,
    step: result.step,
    status: result.status,
    duration_ms: result.durationMs,
    warnings: result.warnings,
  }
  if (result.error === null)
    return Effect.logInfo('step passed').pipe(Effect.annotateLogs(fields))
  return Effect.logWarning('step failed').pipe(
    Effect.annotateLogs({
      ...fields,
      tag: result.error.tag,
      code: result.error.code ?? '',
      detail: result.error.message,
    }),
  )
}
