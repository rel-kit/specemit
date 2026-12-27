/** Types for the `InstalledCli` service. */
import type * as Effect from 'effect/Effect'
import type { CommandResult } from './command-runner.types'
import type { CommandFailed } from './verify.errors'
import type { RuntimeName } from './verify.types'

/** Launches the packed CLI the way a user's shell or script would. */
export interface InstalledCliShape {
  /**
   * Run `<runtime> node_modules/specemit/dist/bin.js <args>` in the project.
   * @param runtime - `node` or `bun`.
   * @param project - The project the tarball was installed into; also the working directory.
   * @param args - Arguments after the command name.
   * @returns The result of a run that exited 0; `CommandFailed` with the output tail otherwise.
   */
  readonly run: (
    runtime: RuntimeName,
    project: string,
    args: ReadonlyArray<string>,
  ) => Effect.Effect<CommandResult, CommandFailed>

  /**
   * Run the `node_modules/.bin/specemit` link directly, so its shebang chooses the runtime.
   * @param project - The project the tarball was installed into.
   * @param args - Arguments after the command name.
   * @returns The result of a run that exited 0; `CommandFailed` otherwise.
   */
  readonly runLink: (
    project: string,
    args: ReadonlyArray<string>,
  ) => Effect.Effect<CommandResult, CommandFailed>

  /**
   * Run a Node script from the installed dependencies, such as `typescript/bin/tsc`.
   * @param project - The project the tarball was installed into.
   * @param script - Path relative to the project's `node_modules`.
   * @param args - Arguments for the script.
   * @returns The result of a run that exited 0; `CommandFailed` otherwise.
   */
  readonly runTool: (
    project: string,
    script: string,
    args: ReadonlyArray<string>,
  ) => Effect.Effect<CommandResult, CommandFailed>
}
