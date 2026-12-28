/**
 * The `SmokeCaller` service: proves a generated SDK works against its real
 * API by running `smoke-driver.ts` in a Bun child process through the shared
 * `CommandRunner` (scoped, time-limited, killed with its process group). The
 * generated SDK imports `zod`, which its own folder does not contain; instead
 * of installing anything, the driver runs with `NODE_PATH` pointing at the
 * repository's `node_modules` and with `--no-install`, so resolution is local
 * and never reaches the network. A driver that gives no answer in time counts
 * as `unavailable` (the remote API hung), not as a failure.
 */
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Schema from 'effect/Schema'
import { CommandRunner } from '../verify-cli-package/command-runner.service'
import type { CorpusEntry, SmokeCall } from './corpus.types'
import type { SmokeResult } from './results.types'
import { RunSettings } from './run-settings.service'
import { SmokeReply } from './smoke.schemas'
import { isTimeout } from './specemit-cli.outcome'
import type {
  SmokeCallerDeps,
  SmokeCallerShape,
  SmokeReply as Reply,
} from './smoke.types'
export type * from './smoke.types'

/** The driver script, beside this module. */
const driver = path.join(import.meta.dirname, 'smoke-driver.ts')

/** Longest one smoke call may take, including starting Bun. */
const smokeTimeoutMs = 60_000

/**
 * The reply for a driver that exited without printing one.
 * @param code - The driver's exit status.
 * @param stderr - What it wrote to stderr.
 * @returns A `failed` reply quoting the end of stderr.
 */
const noReply = (code: number, stderr: string): Reply => ({
  status: 'failed',
  detail: `the driver printed no reply (exit ${code}): ${stderr.trim().slice(-400)}`,
})

/**
 * Run the driver and read its reply.
 * @param deps - The runner and the folders.
 * @param sdkIndex - Absolute path of the generated SDK's `index.ts`.
 * @param request - The call as JSON text.
 * @returns The driver's reply; a timeout is `unavailable`, a start failure or an unreadable reply is `failed`.
 */
const drive = (deps: SmokeCallerDeps, sdkIndex: string, request: string) =>
  deps.runner
    .run({
      command: process.execPath,
      // No auto-install: `zod` must come from the repository, never the network.
      args: ['--no-install', driver, sdkIndex, request],
      cwd: deps.repository,
      env: { NODE_PATH: path.join(deps.repository, 'node_modules') },
      timeoutMs: smokeTimeoutMs,
    })
    .pipe(
      Effect.flatMap((result) =>
        Schema.decodeUnknownEffect(SmokeReply)(result.stdout.trim()).pipe(
          Effect.orElseSucceed(() => noReply(result.code, result.stderr)),
        ),
      ),
      Effect.catchTag('Verify.CommandFailed', (error) =>
        Effect.succeed<Reply>({
          status: isTimeout(error) ? 'unavailable' : 'failed',
          detail: `the smoke call did not finish: ${error.reason}`,
        }),
      ),
    )

/**
 * Make one smoke call, time it and log its outcome.
 * @param deps - The service's dependencies.
 * @param entry - The corpus entry whose SDK was generated.
 * @param smoke - The call to make.
 * @returns The smoke result; never fails.
 */
const callSmoke = Effect.fn('SmokeCaller.call')(function* (
  deps: SmokeCallerDeps,
  entry: CorpusEntry,
  smoke: SmokeCall,
) {
  const sdkIndex = path.join(deps.outDir, 'out', entry.name, 'sdk', 'index.ts')
  const [elapsed, reply] = yield* Effect.timed(
    drive(deps, sdkIndex, JSON.stringify(smoke)),
  )
  const result: SmokeResult = {
    status: reply.status,
    durationMs: Math.round(Duration.toMillis(elapsed)),
    detail: reply.detail,
  }
  yield* Effect.logInfo('smoke call finished').pipe(
    Effect.annotateLogs({
      entry: entry.name,
      call: `${smoke.resource}.${smoke.method}`,
      status: result.status,
      duration_ms: result.durationMs,
    }),
  )
  return result
})

/** Makes live calls through generated SDKs, one child process per call. */
export class SmokeCaller extends Context.Service<
  SmokeCaller,
  SmokeCallerShape
>()('specemit/real-world/SmokeCaller') {
  /** Capture the runner and the folders once. */
  static readonly make = Effect.gen(function* () {
    const settings = yield* RunSettings
    const deps: SmokeCallerDeps = {
      runner: yield* CommandRunner,
      repository: settings.repository,
      outDir: settings.outDir,
    }
    return SmokeCaller.of({
      call: (entry, smoke) => callSmoke(deps, entry, smoke),
    })
  })

  /** The live Layer; needs `RunSettings` and `CommandRunner`. */
  static readonly layer = Layer.effect(this, this.make)
}
