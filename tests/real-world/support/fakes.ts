/**
 * Test doubles for the real-world validation. `fakeRunner` replaces the
 * shared `CommandRunner` with a scripted one that records every command and
 * how many ran at once, so tests prove the CLI is never started twice in
 * parallel without starting any process. `fakeInputs` replaces the download
 * cache, so no test touches the network. `testServices` wires the real
 * `SpecemitCli`, `SmokeCaller` and `Reporter` over those fakes and a temporary
 * results folder; only local temporary files are written.
 */
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { CommandRunner } from '../../../scripts/verify-cli-package/command-runner.service'
import type {
  CommandResult,
  CommandSpec,
} from '../../../scripts/verify-cli-package/command-runner.types'
import { CommandFailed } from '../../../scripts/verify-cli-package/verify.errors'
import { defaultFlags } from '../../../scripts/validate-real-world/flags'
import type { RunFlags } from '../../../scripts/validate-real-world/flags.types'
import { InputStore } from '../../../scripts/validate-real-world/input-store.service'
import { Reporter } from '../../../scripts/validate-real-world/reporter.service'
import {
  RunSettings,
  settingsFor,
} from '../../../scripts/validate-real-world/run-settings.service'
import { SmokeCaller } from '../../../scripts/validate-real-world/smoke.service'
import { SpecemitCli } from '../../../scripts/validate-real-world/specemit-cli.service'
import { InputUnavailable } from '../../../scripts/validate-real-world/validate.errors'
import type { RunnerLog, RunnerScript } from './fakes.types'
export type * from './fakes.types'

/**
 * A finished process with the given stdout.
 * @param stdout - What the process printed.
 * @param code - Its exit status; 0 by default.
 * @returns The command result.
 */
export const printed = (stdout: string, code = 0): CommandResult => ({
  code,
  stdout,
  stderr: '',
})

/** The stdout of a CLI step that passed with one warning diagnostic. */
export const okDocument = JSON.stringify({
  ok: true,
  command: 'sdk',
  result: {
    diagnostics: [{ code: 'W1', severity: 'warning', message: 'careful' }],
  },
})

/** The stdout of a CLI step that failed on the MCP tool limit. */
export const failedDocument = JSON.stringify({
  ok: false,
  error: {
    tag: 'Cli.TargetFailed',
    phase: 'selection',
    exitCode: 1,
    message:
      'The mcp target failed during selection: Select at most 500 operations.',
    diagnostics: [
      {
        code: 'MCP_TOOL_LIMIT',
        severity: 'error',
        message: 'Select at most 500 operations.',
        pointer: '/paths',
      },
    ],
  },
})

/**
 * A timeout as the shared runner reports it.
 * @param spec - The command that passed its deadline.
 * @returns The runner's failure.
 */
export const timedOut = (spec: CommandSpec) =>
  new CommandFailed({ command: spec.command, reason: 'timed out', output: '' })

/**
 * A scripted `CommandRunner` and the log of what it was asked to run.
 * @param script - Decides each command's outcome from its spec.
 * @returns The Layer and its log; `log.peak` is the most commands in flight at once.
 */
export const fakeRunner = (script: RunnerScript) => {
  const log: RunnerLog = { specs: [], active: 0, peak: 0 }
  const run = (spec: CommandSpec) =>
    Effect.gen(function* () {
      log.specs.push(spec)
      log.active += 1
      log.peak = Math.max(log.peak, log.active)
      // Yield so an overlapping command, if any, would start before this one ends.
      yield* Effect.yieldNow
      log.active -= 1
      const outcome = script(spec)
      return outcome instanceof CommandFailed ? yield* outcome : outcome
    })
  const layer = Layer.succeed(
    CommandRunner,
    CommandRunner.of({ run, succeed: run }),
  )
  return { layer, log }
}

/**
 * An `InputStore` that knows which entries have no input.
 * @param missing - Names of entries whose input is unavailable.
 * @returns The Layer; every other entry resolves to `/cache/<name>.json`.
 */
const fakeInputs = (missing: ReadonlyArray<string> = []) =>
  Layer.succeed(
    InputStore,
    InputStore.of({
      resolve: (entry) =>
        missing.includes(entry.name)
          ? Effect.fail(
              new InputUnavailable({
                entry: entry.name,
                url: entry.url,
                detail: 'HTTP 404',
              }),
            )
          : Effect.succeed(`/cache/${entry.name}.json`),
    }),
  )

/**
 * The real services over fakes, writing under a temporary folder.
 * @param outDir - The results folder.
 * @param cliBin - The path treated as the built CLI; a missing file fails the `SpecemitCli` Layer.
 * @param flags - Flag overrides.
 * @param runner - The scripted runner Layer.
 * @param missing - Entries without input.
 * @returns The Layer the workflow runs with.
 */
export const testServices = (
  outDir: string,
  cliBin: string,
  flags: Partial<RunFlags>,
  runner: Layer.Layer<CommandRunner>,
  missing: ReadonlyArray<string> = [],
) =>
  Layer.mergeAll(
    SpecemitCli.layer,
    SmokeCaller.layer,
    Reporter.layer,
    fakeInputs(missing),
  ).pipe(
    Layer.provideMerge(runner),
    Layer.provideMerge(BunFileSystem.layer),
    Layer.provideMerge(
      Layer.succeed(
        RunSettings,
        RunSettings.of({
          ...settingsFor({ ...defaultFlags, ...flags, out: outDir }),
          cliBin,
        }),
      ),
    ),
  )
