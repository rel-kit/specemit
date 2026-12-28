/**
 * The `SpecemitCli` service: runs one step of the built CLI
 * (`packages/cli/dist/bin.js` under Node with a 4 GB heap, the way the manual
 * validation ran it) through the shared `CommandRunner`, which owns the child:
 * its scope kills the whole process group when the step ends, times out or the
 * run is interrupted. The Layer fails with `CliNotBuilt` when `bin.js` is
 * missing, so a run stops before any download. Each step's stdout and stderr
 * are kept in `<out>/logs/`, and every outcome is logged with its entry, step,
 * status and duration.
 */
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import { CommandRunner } from '../verify-cli-package/command-runner.service'
import type { CommandResult } from '../verify-cli-package/command-runner.types'
import { readVerdict } from './cli-result'
import type { StepResult } from './results.types'
import { RunSettings } from './run-settings.service'
import type {
  SpecemitCliDeps,
  SpecemitCliShape,
  StepRequest,
} from './specemit-cli.types'
import { failedToRun, logStep } from './specemit-cli.outcome'
import { stepArgs } from './steps'
import { CliNotBuilt, ReportFailed } from './validate.errors'
export type * from './specemit-cli.types'

/** Node heap limit for the CLI; large specifications need more than the default. */
const heapFlag = '--max-old-space-size=4096'

/**
 * The folder all targets of an entry are written to.
 * @param deps - The run's settings.
 * @param name - The corpus entry's name.
 * @returns `<out>/out/<name>`, absolute.
 */
const outputDir = (deps: SpecemitCliDeps, name: string) =>
  path.join(deps.settings.outDir, 'out', name)

/**
 * Keep a step's raw output for diagnosis; a write failure is only a warning.
 * @param deps - The file system and the log folder.
 * @param request - The step that ran.
 * @param result - The finished process: its JSON document and its progress text.
 * @returns Nothing; never fails.
 */
const keepOutput = (
  deps: SpecemitCliDeps,
  request: StepRequest,
  result: CommandResult,
) => {
  const base = path.join(deps.logs, `${request.entry.name}.${request.step}`)
  return Effect.all([
    deps.fs.writeFileString(`${base}.json`, result.stdout),
    deps.fs.writeFileString(`${base}.stderr.txt`, result.stderr),
  ]).pipe(
    Effect.catch((error) =>
      Effect.logWarning('step output not saved').pipe(
        Effect.annotateLogs({ path: base, detail: error.message }),
      ),
    ),
  )
}

/**
 * Run the CLI once and read its outcome.
 * @param deps - The runner and the settings.
 * @param request - The step to run.
 * @param args - The CLI arguments of the step.
 * @returns The exit status and verdict; a start failure or timeout is a failed verdict without an exit status.
 */
const execute = (
  deps: SpecemitCliDeps,
  request: StepRequest,
  args: ReadonlyArray<string>,
) =>
  deps.runner
    .run({
      command: 'node',
      args: [heapFlag, deps.settings.cliBin, ...args],
      cwd: deps.settings.cliPackage,
      timeoutMs: deps.settings.flags.timeoutSeconds * 1000,
    })
    .pipe(
      Effect.matchEffect({
        onFailure: (error) =>
          Effect.succeed(
            failedToRun(error, deps.settings.flags.timeoutSeconds),
          ),
        onSuccess: (result) =>
          keepOutput(deps, request, result).pipe(
            Effect.andThen(readVerdict(result)),
            Effect.map((verdict) => ({ exitCode: result.code, verdict })),
          ),
      }),
    )

/**
 * Run one step, time it and log its outcome.
 * @param deps - The service's dependencies.
 * @param request - The entry, the step and the input.
 * @returns The step's result; never fails.
 */
const runStep = Effect.fn('SpecemitCli.runStep')(function* (
  deps: SpecemitCliDeps,
  request: StepRequest,
) {
  const args = stepArgs(
    request.step,
    request.entry,
    request.input,
    outputDir(deps, request.entry.name),
  )
  const [elapsed, outcome] = yield* Effect.timed(execute(deps, request, args))
  const result: StepResult = {
    step: request.step,
    status: outcome.verdict.status,
    exitCode: outcome.exitCode,
    durationMs: Math.round(Duration.toMillis(elapsed)),
    warnings: outcome.verdict.warnings,
    error: outcome.verdict.error,
    args,
  }
  yield* logStep(request.entry.name, result)
  return result
})

/** Runs steps of the built CLI, one process at a time. */
export class SpecemitCli extends Context.Service<
  SpecemitCli,
  SpecemitCliShape
>()('specemit/real-world/SpecemitCli') {
  /** Check the CLI is built, create the log folder and capture the dependencies. */
  static readonly make = Effect.gen(function* () {
    const settings = yield* RunSettings
    const runner = yield* CommandRunner
    const fs = yield* FileSystem.FileSystem
    const logs = path.join(settings.outDir, 'logs')
    const built = yield* fs
      .exists(settings.cliBin)
      .pipe(Effect.orElseSucceed(() => false))
    if (!built) return yield* new CliNotBuilt({ path: settings.cliBin })
    yield* fs
      .makeDirectory(logs, { recursive: true })
      .pipe(
        Effect.mapError(
          (error) => new ReportFailed({ path: logs, detail: error.message }),
        ),
      )
    const deps: SpecemitCliDeps = { settings, runner, fs, logs }
    return SpecemitCli.of({
      runStep: (request) => runStep(deps, request),
      outputDir: (entry) => outputDir(deps, entry.name),
    })
  })

  /** The live Layer; needs `RunSettings`, `CommandRunner` and `FileSystem`. */
  static readonly layer = Layer.effect(this, this.make)
}
