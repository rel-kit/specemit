/**
 * The package name questions of the monorepo setup. Names are checked in the
 * normalized form the generated `package.json` gets, so the dependency written
 * to an app always matches it. A name in the configuration is used without
 * asking, because apps already depend on it.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { normalizePackageName } from '@specemit/sdk-generator-core/generator/generate/packageName'
import type { CommandContext } from '../commands/context.types'
import { normalizeFolder } from '../services/workspace.entries'
import { proposePackageName } from '../services/workspace.names'
import type { WorkspaceInfo } from '../services/workspace.types'
import { askUntilUsable } from './setup.ask'
import type { CheckedAnswer, PerPackage } from './setup.types'

/** A name npm accepts once it is normalized: one part, or a scope and one part. */
const packageNamePattern =
  /^(?:@[a-z0-9~-][a-z0-9._~-]*\/)?[a-z0-9~-][a-z0-9._~-]*$/

/**
 * Find where a package name is used already.
 * @param workspace - The monorepo.
 * @param name - Normalized name.
 * @param own - Folders of the generated packages, whose current names do not count.
 * @returns The folder that uses it, or none.
 */
const nameOwner = (
  workspace: WorkspaceInfo,
  name: string,
  own: ReadonlyArray<string>,
): Option.Option<string> => {
  if (Option.contains(workspace.rootName, name))
    return Option.some('the monorepo root')
  return Option.fromNullishOr(
    workspace.members.find(
      (member) => member.name === name && !own.includes(member.folder),
    )?.folder,
  )
}

/**
 * Check a package name.
 * @param workspace - The monorepo.
 * @param answer - Name as typed or configured.
 * @param own - Folders of the generated packages.
 * @param sdk - Folder and name of the SDK package, when the MCP package's name is checked.
 * @returns The normalized name and why it cannot be used, if so.
 */
const checkName = (
  workspace: WorkspaceInfo,
  answer: string,
  own: ReadonlyArray<string>,
  sdk?: { readonly folder: string; readonly name: string },
): CheckedAnswer => {
  const value = normalizePackageName(answer)
  if (!packageNamePattern.test(value))
    return {
      value,
      problem: `"${answer}" is not a valid package name. Choose another name.`,
    }
  const owner =
    sdk?.name === value
      ? Option.some(sdk.folder)
      : nameOwner(workspace, value, own)
  return Option.match(owner, {
    onNone: () => ({ value }),
    onSome: (folder) => ({
      value,
      problem: `The name ${value} is already used by ${folder}. Choose another name.`,
    }),
  })
}

/**
 * Ask for the names of the generated packages.
 * @param workspace - The monorepo.
 * @param folders - Folders chosen for them.
 * @param config - Loaded configuration, whose names are not asked for.
 * @returns Both names, normalized.
 */
export const askNames = Effect.fn('setup.askNames')(function* (
  workspace: WorkspaceInfo,
  folders: PerPackage,
  config: CommandContext['config'],
) {
  const own = [folders.sdk, folders.mcp].flatMap((folder) =>
    folder === undefined ? [] : [normalizeFolder(folder)],
  )
  // A package from an earlier run keeps its name: changing it would need edits in every app.
  const suggest = (folder: string): string =>
    workspace.members.find(
      (member) => member.folder === normalizeFolder(folder),
    )?.name ?? proposePackageName(workspace, folder)
  const sdk = yield* askUntilUsable({
    prompt: {
      id: 'sdk.packageName',
      label: 'SDK package name',
      flag: 'sdk.packageName',
      configKey: 'sdk.packageName',
      message: 'Package name for the SDK?',
      initialValue: suggest(folders.sdk),
    },
    supplied: config.sdk?.packageName,
    check: (answer) => Effect.succeed(checkName(workspace, answer, own)),
  })
  if (folders.mcp === undefined)
    return { sdk, mcp: undefined } satisfies PerPackage
  const mcp = yield* askUntilUsable({
    prompt: {
      id: 'mcp.packageName',
      label: 'MCP package name',
      flag: 'mcp.packageName',
      configKey: 'mcp.packageName',
      message: 'Package name for the MCP server?',
      initialValue: suggest(folders.mcp),
    },
    supplied: config.mcp?.packageName,
    check: (answer) =>
      Effect.succeed(
        checkName(workspace, answer, own, { folder: folders.sdk, name: sdk }),
      ),
  })
  return { sdk, mcp } satisfies PerPackage
})
