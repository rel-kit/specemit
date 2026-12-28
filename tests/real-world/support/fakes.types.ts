/** Types of the test doubles in `fakes.ts`. */
import type {
  CommandResult,
  CommandSpec,
} from '../../../scripts/verify-cli-package/command-runner.types'
import type { CommandFailed } from '../../../scripts/verify-cli-package/verify.errors'

/**
 * Decides what a scripted command does.
 * @param spec - The command the code under test asked for.
 * @returns Its result, or the failure the runner would raise.
 */
export type RunnerScript = (spec: CommandSpec) => CommandResult | CommandFailed

/** What the scripted runner saw; mutated as commands run. */
export interface RunnerLog {
  /** Every command, in the order it was started. */
  readonly specs: Array<CommandSpec>
  /** Commands currently in flight. */
  active: number
  /** The most commands in flight at once. */
  peak: number
}
