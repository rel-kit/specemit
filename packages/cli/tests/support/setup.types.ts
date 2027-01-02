/** Types for the spec support of the monorepo setup in `setup.ts`. */
import type { ScriptedAnswer } from '../../src/services/prompter.types'
import type { RunOutcome } from './harness.types'

/** Answers by question id, one per time the question is asked. */
export type QueuedAnswers = Readonly<
  Record<string, ReadonlyArray<ScriptedAnswer>>
>

/** A question the run asked. */
export type AskedQuestion = {
  /** Question id. */
  readonly id: string
  /** Text shown to the user. */
  readonly message: string
  /** Suggested answer of a text question. */
  readonly suggested?: string | undefined
  /** Values offered by a multiple-choice question. */
  readonly options?: ReadonlyArray<string> | undefined
}

/** What an `init` run asked and did. */
export type SetupOutcome = RunOutcome & {
  /** Every question, in the order it was asked. */
  readonly asked: ReadonlyArray<AskedQuestion>
}

/** One install a spec recorded. */
export type RecordedInstall = {
  /** Command and arguments. */
  readonly command: string
  /** Folder it ran in. */
  readonly cwd: string | undefined
  /** Files of the repository when it ran. */
  readonly files: ReadonlyArray<string>
}
