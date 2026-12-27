/**
 * The non-terminal Reporters, which write through the platform `Stdio`
 * service. `makePlainReporter` prints progress and failures as lines on stderr
 * and the command's result on stdout. `makeJsonReporter` prints the same
 * progress on stderr but holds the result or failure and writes exactly one
 * JSON document to stdout when the run flushes, so stdout stays parseable.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import * as Ref from 'effect/Ref'
import * as Stdio from 'effect/Stdio'
import * as Stream from 'effect/Stream'
import type { FailureReport } from '../errors.types'
import type {
  CommandResult,
  JsonDocument,
  ReporterShape,
} from './reporter.types'

/**
 * Write text to one of the process streams.
 * @param sink - `stdout` or `stderr` sink from `Stdio`.
 * @param text - Text including its trailing newline.
 * @returns A lazy write. A closed stream (for example a pipe to `head`) has no reader left to tell, so its error is dropped.
 */
const write = (
  sink: ReturnType<Stdio.Stdio['stdout']>,
  text: string,
): Effect.Effect<void> =>
  Stream.make(text).pipe(Stream.run(sink), Effect.ignore)

/**
 * Render a failure as stderr lines, one per diagnostic.
 * @param report - Failure to render.
 * @returns The lines, starting with `error: <message>`.
 */
export const failureLines = (report: FailureReport): ReadonlyArray<string> => [
  `error: ${report.message}`,
  ...report.diagnostics.map(
    (d) =>
      `  - [${d.severity}] ${d.code}${d.pointer ? ` at ${d.pointer}` : ''}: ${d.message}`,
  ),
]

/**
 * Build the progress half shared by the plain and JSON reporters.
 * @param stdio - Process streams captured when the Layer is built.
 * @returns Progress calls that print to stderr.
 */
const progress = (stdio: Stdio.Stdio) => {
  const line = (text: string) => write(stdio.stderr(), `${text}\n`)
  return {
    intro: (title: string) => line(title),
    step: (message: string) => line(message),
    warn: (message: string) => line(`warning: ${message}`),
    outro: (message: string) => line(message),
    task: <A, E, R>(label: string, effect: Effect.Effect<A, E, R>) =>
      Effect.andThen(line(`${label}…`), effect),
    line,
  }
}

/** Prints progress and failures to stderr and results to stdout. */
export const makePlainReporter = Effect.gen(function* () {
  const stdio = yield* Stdio.Stdio
  const { line, ...calls } = progress(stdio)
  return {
    mode: 'plain',
    ...calls,
    result: (result: CommandResult) =>
      write(stdio.stdout(), result.lines.map((text) => `${text}\n`).join('')),
    failure: (report: FailureReport) =>
      Effect.forEach(failureLines(report), line, { discard: true }),
    flush: Effect.void,
  } satisfies ReporterShape
})

/** Prints progress to stderr and one JSON document to stdout on flush. */
export const makeJsonReporter = Effect.gen(function* () {
  const stdio = yield* Stdio.Stdio
  const { line: _line, ...calls } = progress(stdio)
  const outcome = yield* Ref.make<Option.Option<JsonDocument>>(Option.none())
  const flush = Effect.gen(function* () {
    const document = yield* Ref.get(outcome)
    if (Option.isNone(document)) return
    yield* write(stdio.stdout(), `${JSON.stringify(document.value, null, 2)}\n`)
  })
  return {
    mode: 'json',
    ...calls,
    result: (result: CommandResult) =>
      Ref.set(
        outcome,
        Option.some({ ok: true, command: result.command, result: result.data }),
      ),
    failure: (report: FailureReport) =>
      Ref.set(outcome, Option.some({ ok: false, error: report })),
    flush,
  } satisfies ReporterShape
})
