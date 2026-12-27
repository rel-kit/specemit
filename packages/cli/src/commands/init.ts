/**
 * `specemit init [spec]`: writes `specemit.config.ts` (or the `--config` path)
 * from the answers without generating anything. The input, targets and output
 * folder resolve flag → existing config → prompt; without a terminal, missing
 * answers fail with `MissingAnswer` naming their flag. An existing file is
 * replaced only after confirmation or with `--force`; `--dry-run` reports the
 * file without writing. Header values are never part of the saved answers.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { Command, Flag } from 'effect/cli'
import { UsageError } from '../errors'
import { ConfigFile } from '../services/config-file.service'
import type {
  SpecemitConfig,
  TargetNameValue,
} from '../services/config-file.types'
import { Prompter } from '../services/prompter.service'
import { Reporter } from '../services/reporter.service'
import { commandContext } from './context'
import { ignorePreviewFolder } from './init.gitignore'
import type { CommandContext } from './context.types'
import { specArgument } from './inspect'
import { resolveInput, resolveOutDir } from './resolve'

/** Target choices, in the order they are offered. */
const targetNames = [
  'sdk',
  'docs',
  'scalar',
  'postman',
  'mcp',
  'openapi',
] as const

/** Config file written when neither `--config` nor an existing file names one. */
const defaultConfigPath = 'specemit.config.ts'

/**
 * Resolve the targets to save.
 * @param flag - `--target` values.
 * @param context - Command context with the loaded config.
 * @returns The targets; asks with a multiselect when neither flag nor config supplies them.
 */
const resolveTargets = Effect.fn('cli.init.resolveTargets')(function* (
  flag: ReadonlyArray<TargetNameValue>,
  context: CommandContext,
) {
  if (flag.length > 0) return flag
  if (context.config.targets && context.config.targets.length > 0)
    return context.config.targets
  const prompter = yield* Prompter
  return yield* prompter.multiselect({
    id: 'targets',
    label: 'targets',
    flag: '--target',
    configKey: 'targets',
    message: 'What should Specemit generate?',
    options: targetNames.map((value) => ({ value, label: value })),
    initialValues: ['sdk', 'docs'],
  })
})

/**
 * Decide whether an existing config file may be replaced.
 * @param path - File about to be written.
 * @param exists - Whether it already exists.
 * @param force - Whether `--force` was passed.
 * @returns `true` to write; fails with `UsageError` when it exists, `--force` is absent and nobody can confirm.
 */
const mayReplace = Effect.fn('cli.init.mayReplace')(function* (
  path: string,
  exists: boolean,
  force: boolean,
) {
  if (!exists || force) return true
  const prompter = yield* Prompter
  if (!prompter.interactive)
    return yield* new UsageError({
      detail: `${path} already exists; pass --force to replace it.`,
    })
  return yield* prompter.confirm({
    id: 'overwrite',
    label: 'permission to replace the config file',
    flag: '--force',
    message: `${path} already exists. Replace it?`,
    initialValue: false,
  })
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
  Effect.fn('cli.init')(function* ({ spec, target }) {
    const context = yield* commandContext({ allowMissing: true })
    const reporter = yield* Reporter
    const configFile = yield* ConfigFile
    yield* reporter.intro('specemit init')
    const input = yield* resolveInput(spec, context)
    const targets = yield* resolveTargets(target, context)
    const out = yield* resolveOutDir(context)
    const path = Option.getOrElse(
      Option.orElse(context.flags.config, () => context.configPath),
      () => defaultConfigPath,
    )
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
    if (write) yield* configFile.write(path, config)
    const ignoredPreview = write ? yield* ignorePreviewFolder() : false
    yield* reporter.result({
      command: 'init',
      lines: [
        write ? `Wrote ${path}` : `Did not write ${path}`,
        `Input: ${input}`,
        `Targets: ${targets.join(', ')}`,
        `Output: ${out}`,
        ...(ignoredPreview ? ['Added .specemit/ to .gitignore'] : []),
      ],
      data: {
        path,
        written: write,
        gitignore: ignoredPreview,
        config: { input, out, targets: [...targets] },
      },
    })
    yield* reporter.outro(
      write ? 'Run `specemit generate` to generate.' : 'Nothing was written.',
    )
  }),
).pipe(
  Command.withDescription(
    'Write specemit.config.ts from your answers without generating',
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
