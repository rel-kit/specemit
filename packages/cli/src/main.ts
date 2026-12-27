/**
 * The CLI program, independent of the runtime. `runWithSession` runs the
 * command tree through `Command.runWith` with a given Prompter and Reporter,
 * captures `effect/cli`'s console output, maps the outcome to one exit code
 * through `exit-codes.ts`, reports the failure, flushes the Reporter, and
 * returns the code; it never fails. `runCli` first detects the run mode.
 * Generator logs are off unless `--log-level` is passed and always go to
 * stderr. `bin.ts` provides the Node or Bun platform; specs provide a test one.
 */
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Logger from 'effect/Logger'
import * as References from 'effect/References'
import { CliConfig, Command, GlobalFlag } from 'effect/cli'
import { specemitCommand } from './commands/app'
import type { ExitCode, FailureReport } from './errors.types'
import { outcomeReport } from './exit-codes'
import {
  flushConsoleCapture,
  makeConsoleCapture,
  withConsoleCapture,
} from './services/console-capture'
import { Reporter } from './services/reporter.service'
import type { ReporterMode } from './services/reporter.types'
import { detectRunMode, sessionLayer, sessionLayersFor } from './session'
import type { SessionLayers } from './session.types'
import { cliVersion } from './version'

/** Built-in flags kept from `effect/cli`; its wizard uses another prompt library, so it is left out. */
const cliConfig = CliConfig.layer({
  builtIns: [
    GlobalFlag.Help,
    GlobalFlag.Version,
    GlobalFlag.Completions,
    GlobalFlag.LogLevel,
  ],
})

/**
 * Whether the Reporter should print a failure. `effect/cli` already printed
 * parse errors and usage, so only the JSON reporter records those.
 * @param report - Failure report.
 * @param mode - Reporter mode.
 * @returns `true` when the Reporter should receive the report.
 */
const reportsFailure = (report: FailureReport, mode: ReporterMode): boolean =>
  report.exitCode !== 0 &&
  (mode === 'json' || report.tag.startsWith('Cli.') || report.tag === 'Defect')

/**
 * Run the command tree with a given Prompter and Reporter.
 * @param argv - Arguments after the executable name.
 * @param layers - Prompter and Reporter for this run.
 * @returns The exit code; needs the platform (`Command.Environment` and `HttpClient`).
 */
export const runWithSession = Effect.fn('cli.run')(function* (
  argv: ReadonlyArray<string>,
  layers: SessionLayers,
) {
  const capture = yield* makeConsoleCapture
  const program = Effect.gen(function* () {
    const exit = yield* withConsoleCapture(
      Command.runWith(specemitCommand, { version: cliVersion })(argv),
      capture,
    ).pipe(Effect.exit)
    const report = outcomeReport(exit)
    const code: ExitCode = report?.exitCode ?? 0
    yield* flushConsoleCapture(capture, code === 0)
    const reporter = yield* Reporter
    if (report && reportsFailure(report, reporter.mode))
      yield* reporter.failure(report)
    yield* reporter.flush
    return code
  })
  return yield* program.pipe(
    Effect.provide(Layer.merge(sessionLayer(layers), cliConfig)),
    Effect.provideService(Logger.LogToStderr, true),
    Effect.provideService(References.MinimumLogLevel, 'None'),
  )
})

/**
 * Run the CLI: detect the mode, then run with the matching Prompter and Reporter.
 * @param argv - Arguments after the executable name.
 * @returns The exit code; never fails.
 */
export const runCli = Effect.fn('cli.main')(function* (
  argv: ReadonlyArray<string>,
) {
  const mode = yield* detectRunMode(argv)
  return yield* runWithSession(argv, sessionLayersFor(mode))
})
