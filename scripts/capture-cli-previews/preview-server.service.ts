/**
 * The `PreviewServer` service: starts `specemit preview` for the generated
 * project as a scoped child process and waits until `GET /` answers 200. The
 * server is raced against its own exit, so a crash during startup fails fast
 * with the server's last output instead of waiting out the deadline. Stopping
 * is the scope's job (see `CommandRunner.start`): SIGINT lets the CLI end the
 * Blume dev server it spawned, so the port is free when the scope has closed.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import * as Schedule from 'effect/Schedule'
import { PreviewNotReady } from './capture.errors'
import type { PreviewEndpoint } from './capture.types'
import type { RunningCommand } from './command-runner.service'
import { CommandRunner } from './command-runner.service'
import { findFreePort } from './preview-server.port'
import type { PreviewServerShape } from './preview-server.types'
export type * from './preview-server.types'

/**
 * Poll the preview root until it answers 200.
 * @param origin - Server origin.
 * @returns Completes when the server is up; fails with `PreviewNotReady` after 240 attempts.
 */
const waitForRoot = (origin: string) =>
  Effect.tryPromise({
    try: async (signal) => {
      const response = await fetch(`${origin}/`, { signal })
      if (response.status !== 200) throw new Error(`HTTP ${response.status}`)
    },
    catch: (error) =>
      new PreviewNotReady({ url: origin, reason: String(error) }),
  }).pipe(Effect.retry({ schedule: Schedule.spaced('500 millis'), times: 240 }))

/**
 * Fail as soon as the server process ends.
 * @param origin - Server origin, for the message.
 * @param server - The running server.
 * @returns Never succeeds; fails with the exit status and the server's tail.
 */
const failWhenExited = (origin: string, server: RunningCommand) =>
  Effect.gen(function* () {
    const code = yield* server.exited
    const tail = yield* server.tail
    return yield* new PreviewNotReady({
      url: origin,
      reason: `the server exited with ${code} before answering:\n${tail}`,
    })
  })

/** Starts and awaits the preview server. */
export class PreviewServer extends Context.Service<
  PreviewServer,
  PreviewServerShape
>()('specemit/capture/PreviewServer') {
  /** Capture the runner and path service and define `start`. */
  static readonly make = Effect.gen(function* () {
    const runner = yield* CommandRunner
    const path = yield* Path.Path

    const start = Effect.fn('PreviewServer.start')(function* (
      paths: Parameters<PreviewServerShape['start']>[0],
      fixedPort: number | undefined,
    ) {
      const port = fixedPort ?? (yield* findFreePort)
      if (port === undefined)
        return yield* new PreviewNotReady({
          url: 'localhost',
          reason: 'no free port found in 47000-48999',
        })
      const origin = `http://localhost:${port}`
      const cli = path.join(paths.repository, 'packages/cli/dist/bin.js')
      yield* Effect.logInfo(`Starting specemit preview on ${origin}`)
      const server = yield* runner.start({
        command: 'node',
        args: [cli, 'preview', paths.output, '--port', String(port)],
        cwd: paths.project,
      })
      yield* waitForRoot(origin).pipe(
        Effect.raceFirst(failWhenExited(origin, server)),
        Effect.timeoutOrElse({
          duration: '3 minutes',
          orElse: () =>
            Effect.fail(
              new PreviewNotReady({ url: origin, reason: 'timed out' }),
            ),
        }),
      )
      const endpoint: PreviewEndpoint = { origin, port }
      return endpoint
    })

    return PreviewServer.of({ start })
  })

  /** The live Layer; needs `CommandRunner` and `Path`. */
  static readonly layer = Layer.effect(this, this.make)
}
