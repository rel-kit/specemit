/**
 * Runs the built `specemit` CLI against the real-world corpus:
 * `bun run test:real-world`. For each public specification and Postman
 * collection in `validate-real-world/corpus.json` it downloads the input into
 * a cache, runs `inspect`, `sdk --verify`, `docs`, `scalar`, `postman`,
 * `mcp --verify --allow-large` and `convert` one process at a time, each under
 * a time limit, and makes a live call through a few generated SDKs. Results
 * go to `<out>/results.json` and `<out>/results.md` (default
 * `auto-generated/real-world/`), the summary to stdout and progress logs to
 * stderr. The exit status is 0 only when every executed step passed.
 *
 * Flags: `--only <regex>`, `--group <ksa|world|postman>`, `--skip-heavy`,
 * `--no-smoke`, `--offline`, `--out <dir>`, `--timeout <seconds>`, `--json`,
 * `--help`. Needs network access and a built CLI
 * (`cd packages/cli && bun run build`); it is not part of CI. The program is
 * in `validate-real-world/`; see its README.
 */
import * as BunChildProcessSpawner from '@effect/platform-bun/BunChildProcessSpawner'
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import * as BunPath from '@effect/platform-bun/BunPath'
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import * as Console from 'effect/Console'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Logger from 'effect/Logger'
import * as FetchHttpClient from 'effect/http/FetchHttpClient'
import { CommandRunner } from './verify-cli-package/command-runner.service'
import { usage } from './validate-real-world/flags'
import { InputStore } from './validate-real-world/input-store.service'
import { Reporter } from './validate-real-world/reporter.service'
import { RunSettings } from './validate-real-world/run-settings.service'
import { SmokeCaller } from './validate-real-world/smoke.service'
import { SpecemitCli } from './validate-real-world/specemit-cli.service'
import { ValidationFailed } from './validate-real-world/validate.errors'
import { validateRealWorld } from './validate-real-world/validate.workflow'

const argv = process.argv.slice(2)
const platform = Layer.mergeAll(BunFileSystem.layer, BunPath.layer)
const runner = CommandRunner.layer.pipe(
  Layer.provide(BunChildProcessSpawner.layer.pipe(Layer.provide(platform))),
)
const settings = RunSettings.layer(argv)
const services = Layer.mergeAll(
  InputStore.layer,
  SpecemitCli.layer,
  SmokeCaller.layer,
  Reporter.layer,
).pipe(
  Layer.provideMerge(runner),
  Layer.provideMerge(FetchHttpClient.layer),
  Layer.provideMerge(platform),
  Layer.provideMerge(settings),
)

/** Progress logs go to stderr, so stdout carries only the summary or `--json`. */
const logs = Logger.layer([Logger.withConsoleError(Logger.formatLogFmt)])

/** Run the validation and fail when the report says a check failed. */
const validate = Effect.gen(function* () {
  const report = yield* validateRealWorld()
  if (report.exitCode !== 0)
    return yield* new ValidationFailed({
      failed: report.totals.failed,
      report: `${report.outDir}/results.md`,
    })
})

/** `--help` prints the flags and builds no service, so it works without a built CLI. */
const program = Effect.gen(function* () {
  if (argv.includes('--help') || argv.includes('-h'))
    return yield* Console.log(usage)
  return yield* validate.pipe(Effect.provide(services))
}).pipe(
  Effect.tapError((error) => Console.error(`\n${error.message}`)),
  Effect.provide(logs),
)

// The failure is printed above, in one message; runMain only sets the exit code.
BunRuntime.runMain(program, { disableErrorReporting: true })
