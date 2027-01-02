/**
 * The questions `specemit generate` asks, each only when its answer is
 * missing: which targets to generate (flag → config → multiselect), the SDK
 * package name (asked only in a terminal, only when `sdk` is selected and
 * neither the config nor a flag gave one, pre-filled with the name derived from
 * the API title), and whether to save the answers to `specemit.config.ts`
 * (offered only after a successful interactive run, never over an existing
 * config file, never for stdin). Nothing here is asked without a terminal;
 * `Prompter.disabled` fails missing answers with exit 2.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { ConfigFile } from '../services/config-file.service'
import type {
  SpecemitConfig,
  TargetNameValue,
} from '../services/config-file.types'
import { Prompter } from '../services/prompter.service'
import { defaultPackageName } from '../targets/sdk.package-name'
import type { CommandContext } from './context.types'
import { generatableTargets } from './generate.targets'

/** Every target in the order `generate` writes it. */
const targetOrder: ReadonlyArray<TargetNameValue> = generatableTargets

/** Config file `generate` offers to write. */
const defaultConfigPath = 'specemit.config.ts'

/**
 * Resolve the targets to generate.
 * @param flag - `--target` values.
 * @param context - Command context with the loaded config.
 * @returns The targets in canonical order without duplicates; asks with a multiselect when neither flag nor config names any.
 */
export const resolveGenerateTargets = Effect.fn('cli.generate.targets')(
  function* (flag: ReadonlyArray<TargetNameValue>, context: CommandContext) {
    const supplied = flag.length > 0 ? flag : context.config.targets ?? []
    const chosen =
      supplied.length > 0
        ? supplied
        : yield* Effect.flatMap(Prompter, (prompter) =>
            prompter.multiselect({
              id: 'targets',
              label: 'targets',
              flag: '--target',
              configKey: 'targets',
              message: 'What should Specemit generate?',
              options: generatableTargets.map((value) => ({
                value,
                label: value,
              })),
              initialValues: ['sdk'],
            }),
          )
    return targetOrder.filter((name) => chosen.includes(name))
  },
)

/**
 * Ask for the SDK package name when it is the one option without a fixed default.
 * @param canonical - Canonical specification, for the suggested name.
 * @param context - Command context with the loaded config.
 * @returns The answer, or none when not asked (no terminal, or the config already names it).
 */
export const askPackageName = Effect.fn('cli.generate.packageName')(function* (
  canonical: CanonicalOpenApi,
  context: CommandContext,
) {
  const prompter = yield* Prompter
  if (!prompter.interactive || context.config.sdk?.packageName !== undefined)
    return Option.none<string>()
  const answer = yield* prompter.text({
    id: 'sdk.packageName',
    label: 'SDK package name',
    flag: 'sdk.packageName',
    configKey: 'sdk.packageName',
    message: 'Package name for the SDK?',
    initialValue: defaultPackageName(canonical),
  })
  return Option.some(answer)
})

/**
 * Offer to save the answers as a config file.
 * @param answers - What this run used.
 * @param context - Command context; an existing config file is never replaced.
 * @returns The path written, or none when nothing was offered or the user declined.
 */
export const offerToSave = Effect.fn('cli.generate.save')(function* (
  answers: SpecemitConfig,
  context: CommandContext,
) {
  const prompter = yield* Prompter
  if (
    !prompter.interactive ||
    context.flags.dryRun ||
    Option.isSome(context.configPath) ||
    answers.input === '-'
  )
    return Option.none<string>()
  const save = yield* prompter.confirm({
    id: 'saveConfig',
    label: 'permission to save the answers',
    flag: 'specemit init',
    message: `Save these answers to ${defaultConfigPath}?`,
    initialValue: true,
  })
  if (!save) return Option.none<string>()
  yield* (yield* ConfigFile).write(defaultConfigPath, answers)
  return Option.some(defaultConfigPath)
})

/**
 * The closing line of a run.
 * @param dryRun - Whether nothing was written.
 * @param saved - The config file written, if any.
 * @returns The outro text.
 */
export const closing = (
  dryRun: boolean,
  saved: Option.Option<string>,
): string => {
  if (Option.isSome(saved)) return `Done. Saved ${saved.value}.`
  return dryRun ? 'Dry run complete.' : 'Done.'
}
