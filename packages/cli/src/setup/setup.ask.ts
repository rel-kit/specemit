/**
 * Asks a text question until its answer can be used. The folder and name
 * questions of the monorepo setup share it: a supplied answer skips the
 * question, a wrong one is explained first, and only a wrong flag ends the run.
 */
import * as Effect from 'effect/Effect'
import { UsageError } from '../errors'
import { Prompter } from '../services/prompter.service'
import { Reporter } from '../services/reporter.service'
import type { CheckedQuestion } from './setup.types'

/**
 * Get a usable answer.
 * @typeParam E - Failures of the check.
 * @typeParam R - Services the check needs.
 * @param question - Question, supplied answer and check.
 * @returns The answer in the form it is saved; `UsageError` (exit 2) when a flag supplied an unusable one, `PromptCancelled` when the user gives up.
 */
export const askUntilUsable = Effect.fn('setup.ask')(function* <E, R>({
  prompt,
  supplied,
  fromFlag = false,
  check,
}: CheckedQuestion<E, R>) {
  const prompter = yield* Prompter
  const reporter = yield* Reporter
  if (supplied !== undefined) {
    const { value, problem } = yield* check(supplied)
    if (problem === undefined) return value
    if (fromFlag)
      return yield* new UsageError({
        detail: `${prompt.flag} cannot be used: ${problem}`,
      })
    yield* reporter.warn(problem)
  }
  let initialValue = prompt.initialValue
  while (true) {
    // A rejected answer stays in the field, so the user can correct it.
    initialValue = yield* prompter.text({ ...prompt, initialValue })
    const { value, problem } = yield* check(initialValue)
    if (problem === undefined) return value
    yield* reporter.warn(problem)
  }
})
