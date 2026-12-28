/**
 * Runs the whole validation over test Layers: the real workflow,
 * `SpecemitCli`, `SmokeCaller` and `Reporter`, with a scripted command runner
 * and input store, so no CLI process starts and nothing is downloaded. It
 * proves the steps run in order and never overlap, that a failure document, a
 * timeout and a missing input are recorded without stopping the run, that an
 * unavailable smoke call leaves the exit status 0, that the report files are
 * written, and that a missing CLI build stops the run at startup. Writes only
 * under a temporary folder that is removed afterwards.
 */
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import { describe, expect, test } from 'bun:test'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Logger from 'effect/Logger'
import * as TestConsole from 'effect/testing/TestConsole'
import type { RunFlags } from '../../scripts/validate-real-world/flags.types'
import { stepNames } from '../../scripts/validate-real-world/steps'
import { validateRealWorld } from '../../scripts/validate-real-world/validate.workflow'
import type { RunnerScript } from './support/fakes'
import {
  failedDocument,
  fakeRunner,
  okDocument,
  printed,
  testServices,
  timedOut,
} from './support/fakes'

/** The smoke driver's reply when the remote API is down. */
const unavailable = printed(
  JSON.stringify({ status: 'unavailable', detail: 'HTTP 503: down' }),
)

/**
 * Run the workflow in a temporary results folder.
 * @param flags - Flag overrides.
 * @param script - What each command does.
 * @param options - Entries without input, and whether the CLI is built.
 * @returns The report, the runner's log, the two result files and what was printed on stdout.
 */
const run = (
  flags: Partial<RunFlags>,
  script: RunnerScript,
  options: { missing?: ReadonlyArray<string>; built?: boolean } = {},
) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const out = yield* fs.makeTempDirectoryScoped({ prefix: 'real-world-' })
    const cliBin = `${out}/bin.js`
    if (options.built !== false) yield* fs.writeFileString(cliBin, '')
    const runner = fakeRunner(script)
    const report = yield* validateRealWorld().pipe(
      Effect.provide(
        testServices(out, cliBin, flags, runner.layer, options.missing),
      ),
    )
    const json = yield* fs.readFileString(`${out}/results.json`)
    const markdown = yield* fs.readFileString(`${out}/results.md`)
    const stdout = (yield* TestConsole.logLines).map(String)
    return { report, log: runner.log, json, markdown, cliBin, stdout }
  }).pipe(Effect.scoped, Effect.provide(quiet))

/** The file system, a captured console and no log output, so test runs print nothing. */
const quiet = Layer.mergeAll(
  BunFileSystem.layer,
  TestConsole.layer,
  Logger.layer([]),
)

/** Every CLI step passes; the smoke driver reports the API as down. */
const allPass: RunnerScript = (spec) =>
  spec.command === 'node' ? printed(okDocument) : unavailable

describe('real-world workflow: steps and smoke', () => {
  test('runs the seven steps in order, one process at a time', async () => {
    const { report, log, cliBin } = await Effect.runPromise(
      run({ only: '^(petstore3|tabby)$' }, allPass),
    )
    const cliRuns = log.specs.filter((spec) => spec.command === 'node')
    expect(cliRuns.map((spec) => spec.args[2])).toEqual([
      ...stepNames,
      ...stepNames,
    ])
    expect(log.peak).toBe(1)
    expect(cliRuns[1]?.args).toEqual([
      '--max-old-space-size=4096', cliBin, 'sdk', '/cache/tabby.json',
      '-o', `${report.outDir}/out/tabby`, '--yes', '--json', '--verify',
    ]) // prettier-ignore
    expect(cliRuns[0]?.timeoutMs).toBe(420_000)
    expect(report.entries.map((entry) => entry.name)).toEqual([
      'tabby',
      'petstore3',
    ])
    expect(report.entries[0]?.steps[1]?.warnings).toBe(1)
  })

  test('an unavailable smoke call is recorded and the run still passes', async () => {
    const { report, log, json } = await Effect.runPromise(
      run({ only: '^petstore3$' }, allPass),
    )
    expect(report.entries[0]?.smoke.status).toBe('unavailable')
    expect(report.exitCode).toBe(0)
    const smoke = log.specs.at(-1)
    expect(smoke?.args[0]).toBe('--no-install')
    expect(smoke?.env?.NODE_PATH).toEndWith('/node_modules')
    expect(JSON.parse(json).totals.smokeUnavailable).toBe(1)
  })
})

describe('real-world workflow: output and failures', () => {
  test('prints the summary, or the JSON report under --json', async () => {
    const summary = await Effect.runPromise(run({ only: '^tabby$' }, allPass))
    expect(summary.stdout).toEqual([summary.markdown])
    const machine = await Effect.runPromise(
      run({ only: '^tabby$', json: true }, allPass),
    )
    expect(machine.stdout).toEqual([machine.json])
    expect(JSON.parse(machine.json).exitCode).toBe(0)
  })

  test('--no-smoke makes no smoke call', async () => {
    const { report, log } = await Effect.runPromise(
      run({ only: '^petstore3$', smoke: false }, allPass),
    )
    expect(log.specs).toHaveLength(7)
    expect(report.entries[0]?.smoke.detail).toBe('--no-smoke')
  })

  test('a failure, a timeout and a missing input are recorded, not thrown', async () => {
    const script: RunnerScript = (spec) => {
      if (spec.args[2] === 'mcp') return printed(failedDocument, 1)
      if (spec.args[2] === 'docs') return timedOut(spec)
      return allPass(spec)
    }
    const { report, markdown } = await Effect.runPromise(
      run({ only: '^(petstore2|tabby)$', timeoutSeconds: 5 }, script, {
        missing: ['tabby'],
      }),
    )
    expect(report.exitCode).toBe(1)
    expect(report.totals).toMatchObject({ ok: 5, failed: 3, skipped: 7 })
    expect(markdown).toContain('| tabby | ✗ | – | – | – | – | – | – | – | – |')
    expect(markdown).toContain('| petstore2 | ✓ | ✓ | ✓ | ✗ | ✓ | ✓ | ✗ | ✓ |')
    expect(markdown).toContain('`Timeout` code `STEP_TIMEOUT`')
    expect(markdown).toContain('timed out after 5 s')
    expect(markdown).toContain('`Cli.TargetFailed` code `MCP_TOOL_LIMIT`')
  })

  test('stops at startup when the CLI is not built', async () => {
    const error = await Effect.runPromise(
      run({}, allPass, { built: false }).pipe(Effect.flip),
    )
    expect(error._tag).toBe('RealWorld.CliNotBuilt')
    expect(error.message).toContain('bun run build')
  })
})
