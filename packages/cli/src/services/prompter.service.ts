/**
 * The `Prompter` service: the only way commands ask the user a question. Its
 * three Layers share one contract (`PrompterShape`): `Prompter.layer` asks in
 * the terminal through Clack, `Prompter.disabled` fails every question with
 * `MissingAnswer` naming the flag and configuration key (CI, pipes, `--yes`,
 * `--json`), and `Prompter.scripted(answers)` answers from a record in tests.
 * `main.ts` picks one Layer per run.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { clackPrompter } from './prompter.clack'
import {
  disabledPrompter,
  makeScriptedPrompter,
  scriptedCancel,
} from './prompter.scripted'
import type { PrompterShape, ScriptedAnswers } from './prompter.types'
export type * from './prompter.types'

/** Asks the user for missing answers; see `PrompterShape` for each question kind. */
export class Prompter extends Context.Service<Prompter, PrompterShape>()(
  'specemit/cli/Prompter',
  { make: Effect.succeed(clackPrompter) },
) {
  /** Ask in the terminal with `@clack/prompts`. */
  static readonly layer: Layer.Layer<Prompter> = Layer.effect(this, this.make)

  /** Never ask: every question fails with `MissingAnswer` (exit 2). */
  static readonly disabled: Layer.Layer<Prompter> = Layer.succeed(
    this,
    disabledPrompter,
  )

  /**
   * Answer from a script, for tests.
   * @param answers - Answers keyed by prompt id; `Prompter.cancel` simulates cancellation.
   * @returns A Layer whose unscripted questions fail with `MissingAnswer`.
   */
  static readonly scripted = (
    answers: ScriptedAnswers,
  ): Layer.Layer<Prompter> => Layer.succeed(this, makeScriptedPrompter(answers))

  /** Scripted answer that cancels the question (exit 130). */
  static readonly cancel = scriptedCancel
}
