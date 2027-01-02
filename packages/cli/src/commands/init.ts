/**
 * `specemit init [spec]`: writes `specemit.config.ts` (or the `--config` path)
 * from the answers. It generates nothing, except when it runs in a terminal at
 * the root of a monorepo and the user accepts the setup: then it also writes
 * the SDK and MCP packages, adds them to the workspace and offers to install
 * (`src/setup/`). The input, targets and output folder resolve flag → existing
 * config → prompt; without a terminal, missing answers fail with
 * `MissingAnswer` naming their flag. An existing file is replaced only after
 * confirmation or with `--force`; `--dry-run` reports the files without
 * writing. Header values are never part of the saved answers.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Command, Flag } from 'effect/cli'
import { ConfigFile } from '../services/config-file.service'
import type {
  SpecemitConfig,
  TargetNameValue,
} from '../services/config-file.types'
import { Reporter } from '../services/reporter.service'
import { SpecSource } from '../services/spec-source.service'
import { setupConfig } from '../setup/setup.config'
import { askSetup, offerSetup, setupTargets } from '../setup/setup.questions'
import { runSetup } from '../setup/setup.run'
import { commandContext } from './context'
import type { CommandContext } from './context.types'
import { mayReplace, resolveTargets, targetNames } from './init.prompts'
import { specArgument } from './inspect'
import { resolveInput, resolveOutDir } from './resolve'

/** Config file written when neither `--config` nor an existing file names one. */
const defaultConfigPath = 'specemit.config.ts'

/**
 * Save the answers without generating.
 * @param input - Specification reference.
 * @param targets - Targets to save.
 * @param path - Configuration file.
 * @param context - Command context.
 * @returns Completion, after reporting what was or was not written.
 */
const saveAnswers = Effect.fn('cli.init.save')(function* (
  input: string,
  targets: ReadonlyArray<TargetNameValue>,
  path: string,
  context: CommandContext,
) {
  const reporter = yield* Reporter
  const out = yield* resolveOutDir(context)
  const config: SpecemitConfig = {
    ...context.config,
    input,
    out,
    targets: [...targets],
  }
  const replace = yield* mayReplace(
    path,
    Option.isSome(context.configPath),
    context.flags.force,
  )
  const write = replace && !context.flags.dryRun
  if (write) yield* (yield* ConfigFile).write(path, config)
  yield* reporter.result({
    command: 'init',
    lines: [
      write ? `Wrote ${path}` : `Did not write ${path}`,
      `Input: ${input}`,
      `Targets: ${targets.join(', ')}`,
      `Output: ${out}`,
    ],
    data: {
      path,
      written: write,
      config: { input, out, targets: [...targets] },
    },
  })
  yield* reporter.outro(
    write ? 'Run `specemit generate` to generate.' : 'Nothing was written.',
  )
})

/**
 * Run `init`.
 * @param spec - The `<spec>` argument.
 * @param targetFlags - `--target` values.
 * @returns Completion; the monorepo setup also fails like `generate` and its install.
 */
const initRun = Effect.fn('cli.init')(function* (
  spec: Option.Option<string>,
  targetFlags: ReadonlyArray<TargetNameValue>,
) {
  const context = yield* commandContext({ allowMissing: true })
  const reporter = yield* Reporter
  yield* reporter.intro('specemit init')
  const path = Option.getOrElse(
    Option.orElse(context.flags.config, () => context.configPath),
    () => defaultConfigPath,
  )
  const monorepo = yield* offerSetup()
  const input = yield* resolveInput(spec, context)
  if (Option.isNone(monorepo)) {
    const targets = yield* resolveTargets(targetFlags, context)
    return yield* saveAnswers(input, targets, path, context)
  }
  // A wrong specification is reported before the other questions, and its title names the folder.
  const loaded = yield* reporter.task(
    'Validating specification',
    (yield* SpecSource).load(input, context.loadOptions),
  )
  const selected = yield* resolveTargets(targetFlags, context)
  const targets = yield* setupTargets(selected)
  if (Option.isNone(targets))
    return yield* saveAnswers(input, selected, path, context)
  const answers = yield* askSetup(
    { workspace: monorepo.value, loaded, targets: targets.value },
    context,
  )
  const exists = Option.isSome(context.configPath)
  if (!(yield* mayReplace(path, exists, context.flags.force)))
    return yield* reporter.outro(`Kept ${path}. Nothing was written.`)
  const config = setupConfig(context.config, input, answers)
  return yield* runSetup(answers, path, { ...context, config })
})

/** `specemit init`. */
export const initCommand = Command.make(
  'init',
  {
    spec: specArgument,
    target: Flag.Literals('target', targetNames).pipe(
      Flag.withAlias('t'),
      Flag.withDescription(
        `Target to save; repeatable: ${targetNames.join(', ')}`,
      ),
      Flag.atLeast(0),
    ),
  },
  Effect.fn('cli.init.command')(({ spec, target }) => initRun(spec, target)),
).pipe(
  Command.withDescription(
    'Write specemit.config.ts from your answers; in a monorepo, also set up the SDK as a package',
  ),
  Command.withExamples([
    {
      command: 'specemit init',
      description: 'Answer the questions in a terminal',
    },
    {
      command: 'specemit init ./openapi.yaml -t sdk -t docs -o ./generated',
      description: 'Write a config without prompts',
    },
  ]),
)
