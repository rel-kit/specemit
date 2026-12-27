/**
 * Pure helpers for the Clack prompter: telling an answer from Clack's cancel
 * symbol, rejecting empty text, and converting between the CLI's typed options
 * and Clack's string options.
 */
import * as clack from '@clack/prompts'
import type { PromptOption } from './prompter.types'

/**
 * Tell a real answer apart from Clack's cancel symbol.
 * @typeParam A - Answer type.
 * @param value - Value a Clack prompt resolved with.
 * @returns Whether the user answered rather than cancelled.
 */
export const isAnswer = <A>(value: A | symbol): value is A =>
  !clack.isCancel(value)

/**
 * Reject empty free-text answers.
 * @param value - Current input.
 * @returns A message while empty, otherwise `undefined`.
 */
export const required = (value: string | undefined): string | undefined =>
  value === undefined || value.trim() === ''
    ? 'An answer is required.'
    : undefined

/**
 * Copy options into Clack's string option shape. Clack's option type is
 * conditional on the value type, so the adapter works with plain strings and
 * maps answers back with `chosen`.
 * @typeParam A - Option value type.
 * @param options - Options in display order.
 * @returns Clack options with the same values, labels and hints.
 */
export const clackOptions = <A extends string>(
  options: ReadonlyArray<PromptOption<A>>,
): Array<clack.Option<string>> =>
  options.map((option) => ({
    value: option.value,
    label: option.label,
    ...(option.hint === undefined ? {} : { hint: option.hint }),
  }))

/**
 * Map Clack's string answers back to the prompt's typed values.
 * @typeParam A - Option value type.
 * @param options - Options the prompt offered.
 * @param values - Values Clack returned; always drawn from `options`.
 * @returns The typed values in the order given.
 */
export const chosen = <A extends string>(
  options: ReadonlyArray<PromptOption<A>>,
  values: ReadonlyArray<string>,
): ReadonlyArray<A> =>
  options
    .filter((option) => values.includes(option.value))
    .map((option) => option.value)
