/**
 * The `CommandRunner` service: every child process of the verification (the
 * CLI build, `npm pack`, `npm install`, the packed CLI under Node and Bun,
 * `tsc`) goes through it. Each command runs in its own scope with a deadline,
 * its two pipes drained concurrently so neither can fill, and the process is
 * killed when the scope closes: on completion, on timeout and on interruption,
 * so no child outlives the verification.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Stream from 'effect/Stream'
import * as ChildProcess from 'effect/process/ChildProcess'
import { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import type {
  CommandResult,
  CommandRunnerShape,
  CommandSpec,
} from './command-runner.types'
import { CommandFailed } from './verify.errors'
export type * from './command-runner.types'

/** Characters of output kept in a failure message. */
const tailCharacters = 4_000

/**
 * Describe a command line for messages.
 * @param spec - The command.
 * @returns Executable and arguments joined by spaces, with the folder it ran in.
 */
const describe = (spec: CommandSpec) =>
  `${[spec.command, ...spec.args].join(' ')} (in ${spec.cwd})`

/**
 * Keep the end of long output, where the error usually is.
 * @param text - Output text.
 * @returns At most `tailCharacters` characters from the end.
 */
const tail = (text: string) => text.slice(-tailCharacters)

/**
 * Spawn a command, collect both pipes and wait for its exit.
 * @param spec - The command.
 * @returns Its result; the process is killed when the surrounding scope closes.
 */
const execute = Effect.fn('CommandRunner.execute')(function* (
  spec: CommandSpec,
) {
  const spawner = yield* ChildProcessSpawner
  const handle = yield* spawner.spawn(
    ChildProcess.make(spec.command, [...spec.args], {
      cwd: spec.cwd,
      env: { NO_COLOR: '1', CI: '1', ...spec.env },
      extendEnv: true,
      stdin: 'ignore',
      stdout: 'pipe',
      stderr: 'pipe',
    }),
  )
  const [stdout, stderr, code] = yield* Effect.all(
    [
      Stream.mkString(Stream.decodeText(handle.stdout)),
      Stream.mkString(Stream.decodeText(handle.stderr)),
      handle.exitCode,
    ],
    { concurrency: 3 },
  )
  return { code: Number(code), stdout, stderr } satisfies CommandResult
})

/**
 * Run a command in its own scope under a deadline.
 * @param services - The context holding the platform's child-process spawner.
 * @param spec - The command.
 * @returns The result; `CommandFailed` when the process cannot start or is too slow.
 */
const runCommand = (
  services: Context.Context<ChildProcessSpawner>,
  spec: CommandSpec,
) =>
  Effect.scoped(execute(spec)).pipe(
    Effect.provideContext(services),
    Effect.mapError(
      (error) =>
        new CommandFailed({
          command: describe(spec),
          reason: `could not run: ${error.message}`,
          output: '',
        }),
    ),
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

/** Spawns bounded, scoped child processes for the package verification. */
export class CommandRunner extends Context.Service<
  CommandRunner,
  CommandRunnerShape
>()('specemit/verify/CommandRunner') {
  /** Capture the spawner's context once and define `run` and `succeed` over it. */
  static readonly make = Effect.gen(function* () {
    const services = yield* Effect.context<ChildProcessSpawner>()
    const run: CommandRunnerShape['run'] = (spec) => runCommand(services, spec)
    const succeed: CommandRunnerShape['succeed'] = (spec) =>
      run(spec).pipe(
        Effect.flatMap((result) =>
          result.code === 0
            ? Effect.succeed(result)
            : Effect.fail(
                new CommandFailed({
                  command: describe(spec),
                  reason: `exit ${result.code}`,
                  output: tail(`${result.stdout}\n${result.stderr}`.trim()),
                }),
              ),
        ),
      )
    return CommandRunner.of({ run, succeed })
  })

  /** The live Layer; provide a `ChildProcessSpawner` (Bun or Node) beneath it. */
  static readonly layer = Layer.effect(this, this.make)
}
