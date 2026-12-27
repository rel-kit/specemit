/**
 * The non-terminal implementations of `PrompterShape`. `disabledPrompter`
 * answers nothing: every question fails with `MissingAnswer` naming the flag
 * and configuration key that supply it, which is how CI runs report a missing
 * answer. `makeScriptedPrompter` answers from a fixed record for tests and
 * fails the same way for any question it was not given; an answer of the wrong
 * kind is a defect in the test, not a user error.
 */
import * as Effect from 'effect/Effect'
import { MissingAnswer, PromptCancelled } from '../errors'
import type {
  MultiSelectPrompt,
  PromptError,
  PrompterShape,
  PromptKey,
  ScriptedAnswer,
  ScriptedAnswers,
  ScriptedCancel,
  SelectPrompt,
} from './prompter.types'

/** The answer that makes a scripted question behave as cancelled. */
export const scriptedCancel: ScriptedCancel = { _tag: 'ScriptedCancel' }

/**
 * The failure for a question nobody can answer.
 * @param key - Question identity naming its flag and config key.
 * @returns A `MissingAnswer` (exit 2).
 */
const missing = (key: PromptKey): MissingAnswer =>
  new MissingAnswer({
    prompt: key.label,
    flag: key.flag,
    configKey: key.configKey,
  })

/** Fails every question, naming the flag that answers it. */
export const disabledPrompter: PrompterShape = {
  interactive: false,
  text: (prompt) => Effect.fail(missing(prompt)),
  password: (prompt) => Effect.fail(missing(prompt)),
  select: (prompt) => Effect.fail(missing(prompt)),
  multiselect: (prompt) => Effect.fail(missing(prompt)),
  confirm: (prompt) => Effect.fail(missing(prompt)),
}

/**
 * Tell a cancellation marker apart from real answers.
 * @param answer - Scripted answer.
 * @returns Whether it is `scriptedCancel`.
 */
const isCancel = (answer: ScriptedAnswer): answer is ScriptedCancel =>
  typeof answer === 'object' && !Array.isArray(answer) && '_tag' in answer

/**
 * Look up a scripted answer and narrow it to the expected kind.
 * @typeParam A - Expected answer kind.
 * @param answers - Script keyed by prompt id.
 * @param key - Question being asked.
 * @param narrow - Returns the answer when it has the right kind, otherwise `undefined`.
 * @returns The answer; `MissingAnswer` when unscripted, `PromptCancelled` for the marker, a defect for the wrong kind.
 */
const lookup = <A>(
  answers: ScriptedAnswers,
  key: PromptKey,
  narrow: (answer: Exclude<ScriptedAnswer, ScriptedCancel>) => A | undefined,
): Effect.Effect<A, PromptError> => {
  const answer = answers[key.id]
  if (answer === undefined) return Effect.fail(missing(key))
  if (isCancel(answer))
    return Effect.fail(new PromptCancelled({ prompt: key.id }))
  const narrowed = narrow(answer)
  return narrowed === undefined
    ? Effect.die(
        new Error(`Scripted answer for "${key.id}" has the wrong kind.`),
      )
    : Effect.succeed(narrowed)
}

/**
 * Pick the option whose value equals a scripted string.
 * @typeParam A - Allowed values.
 * @param prompt - Question with its options.
 * @param value - Scripted value.
 * @returns The matching typed value, or `undefined` when it is not an option.
 */
const optionValue = <A extends string>(
  prompt: SelectPrompt<A> | MultiSelectPrompt<A>,
  value: string,
): A | undefined =>
  prompt.options.find((option) => option.value === value)?.value

/**
 * Narrow a scripted multiselect answer to the prompt's options.
 * @typeParam A - Allowed values.
 * @param prompt - Question with its options.
 * @param answer - Scripted answer.
 * @returns The typed values, or `undefined` when any is not an option.
 */
const optionValues = <A extends string>(
  prompt: MultiSelectPrompt<A>,
  answer: Exclude<ScriptedAnswer, ScriptedCancel>,
): ReadonlyArray<A> | undefined => {
  if (!Array.isArray(answer)) return undefined
  const values = answer.flatMap((value: string) => {
    const matched = optionValue(prompt, value)
    return matched === undefined ? [] : [matched]
  })
  return values.length === answer.length ? values : undefined
}

/**
 * Build a prompter that answers from a script. It reports itself as
 * interactive so commands take the same path as with a person at a terminal.
 * @param answers - Answers keyed by `PromptKey.id`; use `scriptedCancel` to simulate cancellation.
 * @returns A non-interactive prompter for tests.
 */
export const makeScriptedPrompter = (
  answers: ScriptedAnswers,
): PrompterShape => ({
  interactive: true,
  text: (prompt) =>
    lookup(answers, prompt, (a) => (typeof a === 'string' ? a : undefined)),
  password: (prompt) =>
    lookup(answers, prompt, (a) => (typeof a === 'string' ? a : undefined)),
  select: (prompt) =>
    lookup(answers, prompt, (a) =>
      typeof a === 'string' ? optionValue(prompt, a) : undefined,
    ),
  multiselect: (prompt) =>
    lookup(answers, prompt, (a) => optionValues(prompt, a)),
  confirm: (prompt) =>
    lookup(answers, prompt, (a) => (typeof a === 'boolean' ? a : undefined)),
})
