/**
 * Answer resolution shared by every command, in the order flag → configuration
 * file → prompt. An answer supplied by a flag or the config is never asked
 * for. When prompting is disabled, answers with a documented default fall
 * back to it and answers without one fail with `MissingAnswer` naming the flag
 * and config key (exit 2).
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Prompter } from '../services/prompter.service'
import type { CommandContext } from './context.types'

/** Output folder used when neither `--out` nor the config sets one. */
export const defaultOutDir = './specemit'

/**
 * Resolve the specification reference.
 * @param argument - The command's `<spec>` argument.
 * @param context - Command context with the loaded config.
 * @returns The reference; asks "Where is your OpenAPI spec?" when neither argument nor `input` supplies it.
 */
export const resolveInput = Effect.fn('cli.resolveInput')(function* (
  argument: Option.Option<string>,
  context: CommandContext,
) {
  const supplied = Option.orElse(argument, () =>
    Option.fromNullishOr(context.config.input),
  )
  if (Option.isSome(supplied)) return supplied.value
  const prompter = yield* Prompter
  return yield* prompter.text({
    id: 'input',
    label: 'specification location',
    flag: 'the <spec> argument',
    configKey: 'input',
    message: 'Where is your OpenAPI spec?',
    placeholder: './openapi.yaml or https://example.com/openapi.json',
  })
})

/**
 * Resolve the output folder.
 * @param context - Command context with `--out` and the loaded config.
 * @returns The folder; asks with `./specemit` pre-filled in a terminal, otherwise defaults to it.
 */
export const resolveOutDir = Effect.fn('cli.resolveOutDir')(function* (
  context: CommandContext,
) {
  const supplied = Option.orElse(context.flags.out, () =>
    Option.fromNullishOr(context.config.out),
  )
  if (Option.isSome(supplied)) return supplied.value
  const prompter = yield* Prompter
  if (!prompter.interactive) return defaultOutDir
  return yield* prompter.text({
    id: 'out',
    label: 'output folder',
    flag: '--out',
    configKey: 'out',
    message: 'Where should Specemit write the output?',
    initialValue: defaultOutDir,
  })
})

/**
 * Resolve an option that has a default and is never prompted for.
 * @typeParam A - Option value.
 * @param flag - Flag value, if passed.
 * @param config - Config value, if set.
 * @param fallback - Default.
 * @returns The first of flag, config and default.
 */
export const resolveWithDefault = <A>(
  flag: Option.Option<A>,
  config: A | undefined,
  fallback: A,
): A =>
  Option.getOrElse(
    Option.orElse(flag, () => Option.fromNullishOr(config)),
    () => fallback,
  )
