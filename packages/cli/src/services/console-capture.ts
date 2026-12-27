/**
 * Routes everything printed through Effect's `Console` during one run. The
 * `effect/cli` runner prints help with `Console.log` and parse errors with
 * `Console.error`, and the Effect logger writes to `Console.error` when
 * `LogToStderr` is set. The capture holds those lines and, once the outcome is
 * known, writes `log` lines to stdout on success or to stderr on failure, and
 * `error` lines to stderr. That is how a usage error prints its usage on stderr
 * (exit 2) while `--help` prints on stdout (exit 0). Commands never use
 * `Console`; their output goes through the `Reporter`.
 */
import * as Console from 'effect/Console'
import * as Effect from 'effect/Effect'
import * as Stdio from 'effect/Stdio'
import * as Stream from 'effect/Stream'
import { format } from 'node:util'
import type { CapturedLine, ConsoleCapture } from './console-capture.types'
export type * from './console-capture.types'

/**
 * Build a capture for one run. The buffer is allocated per execution.
 * @returns A lazy capture holding a `Console` implementation and its lines.
 */
export const makeConsoleCapture = Effect.sync((): ConsoleCapture => {
  const lines: Array<CapturedLine> = []
  const push =
    (stream: CapturedLine['stream']) =>
    (
      ...args: ReadonlyArray<string | number | boolean | object | undefined>
    ) => {
      lines.push({ stream, text: format(...args) })
    }
  const ignore = () => {}
  const console: Console.Console = {
    assert: ignore,
    clear: ignore,
    count: ignore,
    countReset: ignore,
    debug: push('error'),
    dir: push('log'),
    dirxml: push('log'),
    error: push('error'),
    group: ignore,
    groupCollapsed: ignore,
    groupEnd: ignore,
    info: push('error'),
    log: push('log'),
    table: push('log'),
    time: ignore,
    timeEnd: ignore,
    timeLog: ignore,
    trace: push('error'),
    warn: push('error'),
  }
  return { console, lines }
})

/**
 * Write the captured lines once the run's outcome is known.
 * @param capture - Capture used during the run.
 * @param succeeded - Whether the run exits 0; `log` lines then go to stdout, otherwise to stderr.
 * @returns A lazy write through `Stdio`; a closed stream has no reader to report to, so its error is dropped.
 */
export const flushConsoleCapture = (
  capture: ConsoleCapture,
  succeeded: boolean,
) =>
  Effect.gen(function* () {
    const stdio = yield* Stdio.Stdio
    const text = (stream: CapturedLine['stream']) =>
      capture.lines
        .filter((line) => line.stream === stream)
        .map((line) => `${line.text}\n`)
        .join('')
    const logs = text('log')
    const errors = text('error')
    const write = (sink: ReturnType<Stdio.Stdio['stdout']>, value: string) =>
      value === ''
        ? Effect.void
        : Stream.make(value).pipe(Stream.run(sink), Effect.ignore)
    yield* write(succeeded ? stdio.stdout() : stdio.stderr(), logs)
    yield* write(stdio.stderr(), errors)
  })

/**
 * Run an effect with the capture installed as the `Console`.
 * @typeParam A - Success value.
 * @typeParam E - Failure type.
 * @typeParam R - Required services.
 * @param effect - Effect whose console output is captured.
 * @param capture - Capture to install.
 * @returns The effect with `Console` replaced.
 */
export const withConsoleCapture = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
  capture: ConsoleCapture,
): Effect.Effect<A, E, R> =>
  Effect.provideService(effect, Console.Console, capture.console)
