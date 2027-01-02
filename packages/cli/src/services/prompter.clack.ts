/**
 * The terminal implementation of `PrompterShape` over `@clack/prompts`. Each
 * question runs one Clack prompt inside `Effect.tryPromise`, passing the
 * fiber's `AbortSignal` so interruption closes the prompt; Clack's cancel
 * symbol becomes `PromptCancelled` and a rejected prompt becomes
 * `PromptFailed`. This is the only module that calls Clack's question API.
 */
import * as clack from '@clack/prompts'
import * as Effect from 'effect/Effect'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { PromptCancelled, PromptFailed } from '../errors'
import {
  chosen,
  clackOptions,
  isAnswer,
  required,
} from './prompter.clack.helpers'
import type {
  ConfirmPrompt,
  MultiSelectPrompt,
  PasswordPrompt,
  PromptError,
  PrompterShape,
  PromptKey,
  SelectPrompt,
  TextPrompt,
} from './prompter.types'

/**
 * Run one Clack prompt and translate its outcome.
 * @typeParam A - Answer type returned by the prompt when not cancelled.
 * @param key - Identity of the question, used in failures.
 * @param run - Starts the prompt with the fiber's abort signal.
 * @returns A lazy answer; fails with `PromptCancelled` on cancel and `PromptFailed` on rejection.
 */
const ask = <A>(
  key: PromptKey,
  run: (signal: AbortSignal) => Promise<A | symbol>,
): Effect.Effect<A, PromptError> =>
  observeOperation(
    'Prompter.ask',
    Effect.tryPromise({
      try: run,
      catch: (cause) =>
        new PromptFailed({
          prompt: key.id,
          cause: cause instanceof Error ? cause : new Error(String(cause)),
        }),
    }).pipe(
      Effect.flatMap((answer) =>
        isAnswer(answer)
          ? Effect.succeed(answer)
          : Effect.fail(new PromptCancelled({ prompt: key.id })),
      ),
    ),
    'Debug',
  )

/**
 * Ask for free text with Clack.
 * @param prompt - Question and its defaults.
 * @returns The trimmed answer.
 */
const text = (prompt: TextPrompt) =>
  ask<string>(prompt, (signal) =>
    clack.text({
      message: prompt.message,
      validate: required,
      signal,
      ...(prompt.placeholder === undefined
        ? {}
        : { placeholder: prompt.placeholder }),
      ...(prompt.initialValue === undefined
        ? {}
        : { initialValue: prompt.initialValue }),
    }),
  ).pipe(Effect.map((answer) => answer.trim()))

/**
 * Ask for a secret with masked Clack input.
 * @param prompt - Question.
 * @returns The answer, held only in memory by the caller.
 */
const password = (prompt: PasswordPrompt) =>
  ask<string>(prompt, (signal) =>
    clack.password({ message: prompt.message, validate: required, signal }),
  )

/**
 * Ask for one choice with Clack.
 * @typeParam A - Allowed values.
 * @param prompt - Question and options.
 * @returns The chosen value.
 */
const select = <A extends string>(prompt: SelectPrompt<A>) =>
  ask<string>(prompt, (signal) =>
    clack.select<string>({
      message: prompt.message,
      options: clackOptions(prompt.options),
      signal,
      ...(prompt.initialValue === undefined
        ? {}
        : { initialValue: prompt.initialValue }),
    }),
  ).pipe(
    Effect.flatMap((answer) => {
      const [value] = chosen(prompt.options, [answer])
      return value === undefined
        ? Effect.die(
            new Error(`Clack returned an unknown option for "${prompt.id}".`),
          )
        : Effect.succeed(value)
    }),
  )

/**
 * Ask for several choices with Clack.
 * @typeParam A - Allowed values.
 * @param prompt - Question, options and whether choosing none is allowed.
 * @returns The chosen values in display order; empty only when the question allows it.
 */
const multiselect = <A extends string>(prompt: MultiSelectPrompt<A>) =>
  ask<Array<string>>(prompt, (signal) =>
    clack.multiselect<string>({
      message: prompt.message,
      options: clackOptions(prompt.options),
      required: prompt.allowEmpty !== true,
      signal,
      ...(prompt.initialValues === undefined
        ? {}
        : { initialValues: [...prompt.initialValues] }),
    }),
  ).pipe(Effect.map((values) => chosen(prompt.options, values)))

/**
 * Ask a yes/no question with Clack.
 * @param prompt - Question and default.
 * @returns The answer.
 */
const confirm = (prompt: ConfirmPrompt) =>
  ask<boolean>(prompt, (signal) =>
    clack.confirm({
      message: prompt.message,
      initialValue: prompt.initialValue,
      signal,
    }),
  )

/** The interactive prompter used when stdin and stdout are terminals. */
export const clackPrompter: PrompterShape = {
  interactive: true,
  text,
  password,
  select,
  multiselect,
  confirm,
}
