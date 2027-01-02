/**
 * Works out the conventions the generated packages follow: where the
 * repository keeps its packages, what its type-check script is called, which
 * TypeScript version it uses and whether it formats with Prettier. Majority
 * decides, and the first in folder order wins a tie, so the same repository
 * always gives the same answer. Only Prettier detection touches the disk.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { normalizeFolder } from './workspace.entries'
import { existsAtRoot } from './workspace.package-manager'
import type {
  PackageManifest,
  WorkspaceConventions,
  WorkspaceDeps,
  WorkspaceMember,
} from './workspace.types'

/** Parent folder used when the workspace does not show one. */
const defaultPackagesFolder = 'packages'

/** Prettier configuration files, besides the `prettier` key of `package.json`. */
const prettierFiles: ReadonlyArray<string> = [
  '.prettierrc',
  ...['json', 'json5', 'yaml', 'yml', 'toml', 'js', 'cjs', 'mjs', 'ts'].map(
    (extension) => `.prettierrc.${extension}`,
  ),
  ...['js', 'cjs', 'mjs', 'ts'].map(
    (extension) => `prettier.config.${extension}`,
  ),
]

/** A command that runs `tsc`, alone or among others. */
const runsTsc = /(?:^|[\s;&|/])tsc(?:\s|$)/

/** Names of scripts for another task, which may run `tsc` as one of their steps. */
const otherTask =
  /^(?:(?:build|compile|clean|dev|start|watch|lint|test|format|release|generate)(?:$|[:-])|pre|post)/

/** Names that say the script checks types. */
const checkName = /type|check|tsc/i

/** Flags that make `tsc` write, clean or keep running instead of only checking. */
const notACheck = /\s(?:--watch|-w|--clean|--emitDeclarationOnly)(?:\s|$)/

/**
 * Find the most frequent value.
 * @param values - Values in folder order.
 * @returns The one that occurs most, the first of several equals, or none for an empty list.
 */
export const mostCommon = (
  values: ReadonlyArray<string>,
): Option.Option<string> => {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  const [best] = [...counts].sort(([, a], [, b]) => b - a)
  return Option.map(Option.fromNullishOr(best), ([value]) => value)
}

/**
 * Names of a package's scripts that check types.
 * @param manifest - The package's `package.json`.
 * @returns Scripts that run `tsc`, are not named after another task, and either say so in their name or pass `--noEmit`.
 */
const typeCheckScripts = (manifest: PackageManifest): ReadonlyArray<string> =>
  Object.entries(manifest.scripts)
    .filter(
      ([name, command]) =>
        runsTsc.test(command) &&
        !notACheck.test(command) &&
        !otherTask.test(name) &&
        (checkName.test(name) || command.includes('--noEmit')),
    )
    .map(([name]) => name)

/**
 * Find the folder that holds the repository's packages.
 * @param entries - Workspace patterns as declared.
 * @param members - Member packages.
 * @returns `packages` when the workspace has `packages/*`, else the folder of the `<folder>/*` pattern with the most members, leaving out `apps/*` and folders outside the root.
 */
const packagesFolder = (
  entries: ReadonlyArray<string>,
  members: ReadonlyArray<WorkspaceMember>,
): string => {
  const parents = entries
    .map((entry) => /^([\w@.][\w@./-]*)\/\*$/.exec(normalizeFolder(entry))?.[1])
    .filter((parent) => parent !== undefined)
    .filter((parent) => parent !== 'apps' && !parent.startsWith('..'))
  if (parents.includes(defaultPackagesFolder)) return defaultPackagesFolder
  const size = (parent: string) =>
    members.filter(({ folder }) => folder.startsWith(`${parent}/`)).length
  const [largest] = [...parents].sort((a, b) => size(b) - size(a))
  return largest ?? defaultPackagesFolder
}

/**
 * Whether the repository formats with Prettier.
 * @param deps - Platform services and the root.
 * @param manifest - Root `package.json`.
 * @returns `true` when the root depends on Prettier or has its configuration.
 */
const usesPrettier = Effect.fn('Workspace.usesPrettier')(function* (
  deps: WorkspaceDeps,
  manifest: PackageManifest,
) {
  const listed = Object.values(manifest.groups).some(
    (group) => group['prettier'] !== undefined,
  )
  if (listed || manifest.hasPrettierKey) return true
  for (const file of prettierFiles)
    if (yield* existsAtRoot(deps, file)) return true
  return false
})

/**
 * Report the conventions of a workspace.
 * @param deps - Platform services and the root.
 * @param manifest - Root `package.json`.
 * @param entries - Workspace patterns as declared.
 * @param members - Member packages, sorted by folder.
 * @returns The conventions; never fails.
 */
export const readConventions = Effect.fn('Workspace.readConventions')(
  function* (
    deps: WorkspaceDeps,
    manifest: PackageManifest,
    entries: ReadonlyArray<string>,
    members: ReadonlyArray<WorkspaceMember>,
  ) {
    const versions = members.flatMap(({ manifest: { groups } }) => {
      const version =
        groups.devDependencies['typescript'] ??
        groups.dependencies['typescript']
      return version === undefined ? [] : [version]
    })
    return {
      packagesFolder: packagesFolder(entries, members),
      typeCheckScript: mostCommon(
        members.flatMap((member) => typeCheckScripts(member.manifest)),
      ),
      typescriptVersion: mostCommon(versions),
      usesPrettier: yield* usesPrettier(deps, manifest),
    } satisfies WorkspaceConventions
  },
)
