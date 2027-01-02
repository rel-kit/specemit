/**
 * The questions `specemit init` asks with or without the monorepo setup: which
 * targets to save and whether an existing configuration file may be replaced.
 * Without a terminal they fail with exit 2 and name the flag that answers them.
 */
import * as Effect from 'effect/Effect'
import { UsageError } from '../errors'
import type { TargetNameValue } from '../services/config-file.types'
import { Prompter } from '../services/prompter.service'
import type { CommandContext } from './context.types'

/** Target choices, in the order they are offered. */
export const targetNames = [
  'sdk',
  'docs',
  'scalar',
  'postman',
  'mcp',
  'openapi',
] as const

/**
 * Resolve the targets to save.
 * @param flag - `--target` values.
 * @param context - Command context with the loaded config.
 * @returns The targets; asks with a multiselect when neither flag nor config supplies them.
 */
export const resolveTargets = Effect.fn('cli.init.resolveTargets')(function* (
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
export const mayReplace = Effect.fn('cli.init.mayReplace')(function* (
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
