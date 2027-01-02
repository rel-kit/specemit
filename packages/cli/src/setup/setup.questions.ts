/**
 * The questions of the monorepo setup, in the order a user meets them. `init`
 * first calls `offerSetup`, then asks for the input and targets itself, and
 * then calls `askSetup` for the folders, names, apps and the install. Nothing
 * here writes: the answers hold prepared edits that `setup.run.ts` applies.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import type { CommandContext } from '../commands/context.types'
import { generatableTargets } from '../commands/generate.targets'
import type { TargetNameValue } from '../services/config-file.types'
import { Prompter } from '../services/prompter.service'
import { Reporter } from '../services/reporter.service'
import { Workspace } from '../services/workspace.service'
import type {
  PackageManagerName,
  WorkspaceInfo,
} from '../services/workspace.types'
import { askApps } from './setup.apps'
import { askFolders } from './setup.folders'
import { installCommand } from './setup.install'
import { askNames } from './setup.names'
import type { SetupAnswers, SetupInput } from './setup.types'

/** Package manager names as their projects write them. */
const displayNames: Readonly<Record<PackageManagerName, string>> = {
  bun: 'Bun',
  npm: 'npm',
  pnpm: 'pnpm',
  yarn: 'Yarn',
}

/**
 * Offer the setup in a terminal at the root of a monorepo.
 * @returns The monorepo when the user accepts; none when they decline, there is no terminal, or the folder is not a monorepo root.
 */
export const offerSetup = Effect.fn('setup.offer')(function* () {
  const prompter = yield* Prompter
  if (!prompter.interactive) return Option.none<WorkspaceInfo>()
  const found = yield* (yield* Workspace).inspect
  if (Option.isNone(found)) return found
  const { packageManager, taskRunners } = found.value
  const tools = [displayNames[packageManager.name], ...taskRunners].join(
    ' and ',
  )
  const accepted = yield* prompter.confirm({
    id: 'monorepo',
    label: 'permission to set up the monorepo',
    flag: '--yes to skip the setup',
    message: `This is a monorepo with ${tools}. Generate the SDK as a package and add it to the workspace?`,
    initialValue: true,
  })
  return accepted ? found : Option.none<WorkspaceInfo>()
})

/**
 * Choose the targets of a setup.
 * @param selected - Targets the user selected.
 * @returns The targets in the order they are written, with `sdk` added for `mcp`; none when neither is selected, because there is no package to generate.
 */
export const setupTargets = Effect.fn('setup.targets')(function* (
  selected: ReadonlyArray<TargetNameValue>,
) {
  if (!selected.includes('sdk') && !selected.includes('mcp'))
    return Option.none<SetupInput['targets']>()
  if (!selected.includes('sdk'))
    yield* (yield* Reporter).step(
      'The MCP server uses the SDK package, so the sdk target is included.',
    )
  return Option.some(
    generatableTargets.filter(
      (name) => name === 'sdk' || selected.includes(name),
    ),
  )
})

/**
 * Ask for everything the setup still needs.
 * @param input - Monorepo, specification and targets.
 * @param context - Command context; its flags and configuration skip the questions they answer.
 * @returns The answers; nothing has been written. Cancelling any question fails with `PromptCancelled`.
 */
export const askSetup = Effect.fn('setup.askSetup')(function* (
  input: SetupInput,
  context: CommandContext,
) {
  const { workspace } = input
  const { config, flags } = context
  const folders = yield* askFolders(input, context)
  const names = yield* askNames(workspace, folders, config)
  const mcpFolder = folders.mcp ?? config.mcp?.out
  const apps = yield* askApps(workspace, names.sdk, [
    folders.sdk,
    ...(mcpFolder === undefined ? [] : [mcpFolder]),
  ])
  const install = flags.dryRun
    ? false
    : yield* (yield* Prompter).confirm({
        id: 'install',
        label: 'permission to install',
        flag: 'the install command',
        message: `Run \`${installCommand(workspace)}\` when the files are written?`,
        initialValue: true,
      })
  return { ...input, folders, names, apps, install } satisfies SetupAnswers
})
