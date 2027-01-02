/** Types for the `Terminal` service. */
import type * as Effect from 'effect/Effect'
import type { CommandFailed } from '../verify-cli-package/verify.errors'

/** What to press when a question appears. */
export type TerminalAnswer = {
  /** Text of the question. */
  readonly question: string
  /** Keys to send, ending with the one that submits. */
  readonly keys: string
}

/** An interactive run. */
export type TerminalRun = {
  readonly command: string
  readonly args: ReadonlyArray<string>
  readonly cwd: string
  /** The whole environment of the process. */
  readonly env: Readonly<Record<string, string | undefined>>
  /** Answers in the order the questions must appear. */
  readonly answers: ReadonlyArray<TerminalAnswer>
}

/** Runs programs that need a terminal. */
export interface TerminalShape {
  /**
   * Run a program in a pseudo-terminal and answer its questions.
   * @param run - Program, folder, environment and answers.
   * @returns Everything it printed, without escape codes; `CommandFailed` with the end of the output when a question does not appear, it exits non-zero or takes too long.
   */
  readonly run: (run: TerminalRun) => Effect.Effect<string, CommandFailed>
}
