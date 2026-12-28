/**
 * The `CommandRunner` service: every child process of the capture program goes
 * through it. `run` executes a bounded command (the CLI build, the generate
 * run) and returns its output; `start` spawns a long-running one (the preview
 * server, Chrome) into the caller's scope, drains its output into a bounded
 * tail so the pipes never fill, and stops it on scope close with SIGINT, then
 * SIGKILL after five seconds. The spawner's process-group handling also stops
 * grandchildren such as Chrome's helper processes.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Fiber from 'effect/Fiber'
import * as Layer from 'effect/Layer'
import * as Ref from 'effect/Ref'
import * as Scope from 'effect/Scope'
import * as Stream from 'effect/Stream'
import * as ChildProcess from 'effect/process/ChildProcess'
import type { ChildProcessHandle } from 'effect/process/ChildProcessSpawner'
import { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import { CommandFailed } from './capture.errors'
import type {
  CommandRunnerShape,
  CommandSpec,
  RunningCommand,
} from './command-runner.types'
export type * from './command-runner.types'

/** Output lines kept for failure messages. */
const tailLines = 40

/**
 * Describe a command line for messages.
 * @param spec - The command.
 * @returns Executable and arguments joined by spaces.
 */
const describe = (spec: CommandSpec) => [spec.command, ...spec.args].join(' ')

/**
 * Build the child process description shared by `run` and `start`.
 * @param spec - The command.
 * @returns A `ChildProcess` command that inherits the environment plus `spec.env`.
 */
const toProcess = (spec: CommandSpec) =>
  ChildProcess.make(spec.command, [...spec.args], {
    cwd: spec.cwd,
    env: { ...spec.env, NO_COLOR: '1', BROWSER: 'none' },
    extendEnv: true,
    stdin: 'ignore',
    stdout: 'pipe',
    stderr: 'pipe',
  })

/**
 * Append decoded output lines to the bounded tail.
 * @param tail - The tail the lines are added to.
 * @param handle - The running child.
 * @returns An effect that ends when both pipes close.
 */
const drainInto = (
  tail: Ref.Ref<ReadonlyArray<string>>,
  handle: ChildProcessHandle,
) => {
  const lines = (stream: typeof handle.stdout) =>
    Stream.runForEach(Stream.splitLines(Stream.decodeText(stream)), (line) =>
      Ref.update(tail, (all) => [...all, line].slice(-tailLines)),
    )
  return Effect.all([lines(handle.stdout), lines(handle.stderr)], {
    concurrency: 2,
    discard: true,
  })
}

/**
 * Spawn a command into the caller's scope and drain its output.
 * @param spec - The command to start.
 * @returns A handle for the output tail and the exit status; the process is stopped with SIGINT (then SIGKILL after five seconds) when the scope closes.
 */
const startProcess = Effect.fn('CommandRunner.start')(function* (
  spec: CommandSpec,
) {
  const spawner = yield* ChildProcessSpawner
  const scope = yield* Scope.Scope
  const handle = yield* spawner.spawn(toProcess(spec)).pipe(
    Effect.mapError(
      (error) =>
        new CommandFailed({
          command: describe(spec),
          reason: `could not start: ${error.message}`,
          output: '',
        }),
    ),
  )
  const tail = yield* Ref.make<ReadonlyArray<string>>([])
  const drain = yield* Effect.forkIn(
    Effect.ignore(drainInto(tail, handle)),
    scope,
  )
  // Stop with SIGINT so the CLI closes its server itself; SIGKILL is the backstop.
  yield* Effect.addFinalizer(() =>
    Effect.ignore(
      handle.kill({ killSignal: 'SIGINT', forceKillAfter: '5 seconds' }),
    ),
  )
  const running: RunningCommand = {
    tail: Ref.get(tail).pipe(Effect.map((lines) => lines.join('\n'))),
    exited: handle.exitCode.pipe(
      // The tail is complete only after both pipes closed.
      Effect.tap(() => Fiber.await(drain)),
      Effect.map(Number),
      Effect.mapError(
        (error) =>
          new CommandFailed({
            command: describe(spec),
            reason: error.message,
            output: '',
          }),
      ),
    ),
  }
  return running
})

/**
 * Run a command to its end inside its own scope.
 * @param start - The service's `start`.
 * @param spec - The command, with its optional deadline.
 * @returns The combined output; fails with `CommandFailed` on a non-zero exit or after the deadline.
 */
const runToEnd = (start: CommandRunnerShape['start'], spec: CommandSpec) =>
  Effect.scoped(
    Effect.gen(function* () {
      const process = yield* start(spec)
      const code = yield* process.exited
      const text = yield* process.tail
      if (code !== 0)
        return yield* new CommandFailed({
          command: describe(spec),
          reason: `exit ${code}`,
          output: text,
        })
      return text
    }),
  ).pipe(
    Effect.timeoutOrElse({
      duration: spec.timeoutMs ?? 120_000,
      orElse: () =>
        Effect.fail(
          new CommandFailed({
            command: describe(spec),
            reason: 'timed out',
            output: '',
          }),
        ),
    }),
  )

/** Spawns bounded and scoped child processes for the capture program. */
export class CommandRunner extends Context.Service<
  CommandRunner,
  CommandRunnerShape
>()('specemit/capture/CommandRunner') {
  /** Capture the spawner once and define `run` and `start` over it. */
  static readonly make = Effect.gen(function* () {
    const spawner = yield* ChildProcessSpawner
    const start: CommandRunnerShape['start'] = (spec) =>
      startProcess(spec).pipe(
        Effect.provideService(ChildProcessSpawner, spawner),
      )
    const run: CommandRunnerShape['run'] = (spec) => runToEnd(start, spec)
    return CommandRunner.of({ run, start })
  })

  /** The live Layer; provide a `ChildProcessSpawner` (Bun or Node) beneath it. */
  static readonly layer = Layer.effect(this, this.make)
}
