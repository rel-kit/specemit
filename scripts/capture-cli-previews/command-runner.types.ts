/** Types for the `CommandRunner` service. */
import type * as Effect from 'effect/Effect'
import type * as Scope from 'effect/Scope'
import type { CommandFailed } from './capture.errors'

/** A child command to run: executable, arguments, folder and extra environment. */
export interface CommandSpec {
  readonly command: string
  readonly args: ReadonlyArray<string>
  readonly cwd: string
  /** Added to the inherited environment. */
  readonly env?: Readonly<Record<string, string>> | undefined
  /** Deadline in milliseconds for `run`; defaults to two minutes. */
  readonly timeoutMs?: number | undefined
}

/** A child process that lives in the caller's scope. */
export interface RunningCommand {
  /** The last output lines, newest last, for failure messages. */
  readonly tail: Effect.Effect<string>
  /** Resolves with the exit status once the process has ended. */
  readonly exited: Effect.Effect<number, CommandFailed>
}

/** Operations the capture program needs from child processes. */
export interface CommandRunnerShape {
  /**
   * Run a command to completion and return its combined output.
   * @param spec - Command, arguments, folder, environment and deadline.
   * @returns Stdout and stderr text; fails with `CommandFailed` on a non-zero exit or timeout.
   */
  readonly run: (spec: CommandSpec) => Effect.Effect<string, CommandFailed>

  /**
   * Start a long-running command owned by the caller's scope.
   * @param spec - Command, arguments, folder and environment.
   * @returns A handle for its output tail and exit; closing the scope stops it with SIGINT, then SIGKILL after five seconds.
   */
  readonly start: (
    spec: CommandSpec,
  ) => Effect.Effect<RunningCommand, CommandFailed, Scope.Scope>
}
