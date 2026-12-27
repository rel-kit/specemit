/** Types for the `CommandRunner` service. */
import type * as Effect from 'effect/Effect'
import type { CommandFailed } from './verify.errors'

/** A child command to run: executable, arguments, folder and extra environment. */
export interface CommandSpec {
  readonly command: string
  readonly args: ReadonlyArray<string>
  readonly cwd: string
  /** Added to the inherited environment. */
  readonly env?: Readonly<Record<string, string>> | undefined
  /** Deadline in milliseconds; defaults to two minutes. */
  readonly timeoutMs?: number | undefined
}

/** What a finished child command produced. */
export interface CommandResult {
  /** The exit status. */
  readonly code: number
  /** Everything written to standard output. */
  readonly stdout: string
  /** Everything written to standard error. */
  readonly stderr: string
}

/** Operations the verification needs from child processes. */
export interface CommandRunnerShape {
  /**
   * Run a command to its end and return its status and output, whatever the status.
   * @param spec - Command, arguments, folder, environment and deadline.
   * @returns The result; fails with `CommandFailed` only when the process cannot start or passes its deadline.
   */
  readonly run: (
    spec: CommandSpec,
  ) => Effect.Effect<CommandResult, CommandFailed>

  /**
   * Run a command that must exit 0.
   * @param spec - Command, arguments, folder, environment and deadline.
   * @returns The result; fails with `CommandFailed` carrying the output tail on a non-zero exit.
   */
  readonly succeed: (
    spec: CommandSpec,
  ) => Effect.Effect<CommandResult, CommandFailed>
}
