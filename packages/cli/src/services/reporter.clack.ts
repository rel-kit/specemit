/**
 * The terminal Reporter over `@clack/prompts`: intro and outro frame the run,
 * steps and warnings use Clack's log, tasks show a spinner that is stopped by
 * a finalizer on success, failure or interruption, results appear in a note and
 * failures as error lines. Clack writes to the process stdout directly, which is
 * a terminal whenever this Reporter is selected.
 */
import * as clack from '@clack/prompts'
import * as Effect from 'effect/Effect'
import * as Exit from 'effect/Exit'
import type { FailureReport } from '../errors.types'
import { failureLines } from './reporter.stream'
import type { CommandResult, ReporterShape } from './reporter.types'

/**
 * Run an effect under a Clack spinner.
 * @typeParam A - Success value.
 * @typeParam E - Failure type.
 * @typeParam R - Required services.
 * @param label - Text shown beside the spinner.
 * @param effect - Work to observe; its outcome is returned unchanged.
 * @returns The effect, with the spinner started before and settled after it.
 */
const task = <A, E, R>(label: string, effect: Effect.Effect<A, E, R>) =>
  Effect.acquireUseRelease(
    Effect.sync(() => {
      const spinner = clack.spinner()
      spinner.start(label)
      return spinner
    }),
    () => effect,
    (spinner, exit) =>
      Effect.sync(() =>
        Exit.isSuccess(exit) ? spinner.stop(label) : spinner.error(label),
      ),
  )

/**
 * Show a failure; cancellation gets Clack's cancel frame instead of an error.
 * @param report - Failure to show.
 * @returns A lazy print.
 */
const failure = (report: FailureReport) =>
  Effect.sync(() => {
    if (report.exitCode === 130) return clack.cancel(report.message)
    const [first = '', ...rest] = failureLines(report)
    clack.log.error([first.replace(/^error: /, ''), ...rest].join('\n'))
  })

/** The interactive Reporter used when stdin and stdout are terminals. */
export const clackReporter: ReporterShape = {
  mode: 'interactive',
  intro: (title) => Effect.sync(() => clack.intro(title)),
  step: (message) => Effect.sync(() => clack.log.step(message)),
  warn: (message) => Effect.sync(() => clack.log.warn(message)),
  task,
  result: (result: CommandResult) =>
    Effect.sync(() => clack.note(result.lines.join('\n'), result.command)),
  failure,
  outro: (message) => Effect.sync(() => clack.outro(message)),
  flush: Effect.void,
}
