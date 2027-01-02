/**
 * Checks that the names in the configuration are the ones the packages have.
 * A package's `package.json` belongs to the user after the first run, so a new
 * name in the configuration is never written there: renaming only one file
 * would break the next install. The run stops instead and names every file
 * that still has the old name.
 */
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Option from 'effect/Option'
import * as Path from 'effect/Path'
import { UsageError } from '../errors'
import type { ManifestTargetRecord } from '../manifest/manifest.types'
import { WorkingDirectory } from '../services/working-directory'
import { readPackageManifest } from '../services/workspace.manifest'
import type { PackageManifest } from '../services/workspace.types'
import type {
  MonorepoRun,
  PackageManifests,
  PackageNames,
} from './run-layout.types'

/**
 * Whether a `package.json` has a name, as its own or as a dependency.
 * @param manifest - Parsed file.
 * @param name - Package name.
 * @returns `true` when it does.
 */
const mentions = (manifest: PackageManifest, name: string): boolean =>
  Option.contains(manifest.name, name) ||
  Object.values(manifest.groups).some((group) => group[name] !== undefined)

/**
 * Read the `package.json` in a folder.
 * @param folder - Folder, relative to the working directory.
 * @returns The parsed file; none when it is missing or not a JSON object.
 */
const manifestIn = Effect.fn('layout.packageManifest')(function* (
  folder: string,
) {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const root = path.resolve(yield* WorkingDirectory, folder)
  const read = yield* readPackageManifest({ fs, path, root }, 'package.json')
  return Option.map(read, ({ manifest }) => manifest)
})

/**
 * Read the `package.json` of a generated package.
 * @param folder - Package folder; none when it is not configured.
 * @param record - What the folder's manifest records for the package's target.
 * @returns The parsed file; none when Specemit did not write it or it is gone.
 */
const ownManifest = Effect.fn('layout.ownManifest')(function* (
  folder: string | undefined,
  record: ManifestTargetRecord | undefined,
) {
  const listed = record?.files.some((file) => file.path === 'package.json')
  if (folder === undefined || !listed) return Option.none<PackageManifest>()
  return yield* manifestIn(folder)
})

/**
 * Find a name that the configuration no longer uses but a package still does.
 * @param names - Configured names.
 * @param sdk - SDK package's `package.json`.
 * @param mcp - MCP package's `package.json`.
 * @param recorded - SDK name of the previous run.
 * @returns The old name with the configuration key that changed, or nothing.
 */
const oldName = (
  names: PackageNames,
  sdk: Option.Option<PackageManifest>,
  mcp: Option.Option<PackageManifest>,
  recorded: string | undefined,
) => {
  const nameOf = (file: Option.Option<PackageManifest>) =>
    Option.getOrUndefined(Option.flatMap(file, ({ name }) => name))
  const sdkName = nameOf(sdk)
  if (sdkName !== undefined && sdkName !== names.sdk)
    return { old: sdkName, wanted: names.sdk, key: 'sdk.packageName' }
  const mcpName = nameOf(mcp)
  if (mcpName !== undefined && names.mcp && mcpName !== names.mcp)
    return { old: mcpName, wanted: names.mcp, key: 'mcp.packageName' }
  const stale =
    recorded !== undefined &&
    recorded !== names.sdk &&
    Option.exists(mcp, (manifest) => mentions(manifest, recorded))
  return stale
    ? { old: recorded, wanted: names.sdk, key: 'sdk.packageName' }
    : undefined
}

/**
 * Stop a run whose configuration renames a generated package.
 * @param layout - The monorepo layout of the run.
 * @param outDir - SDK package folder.
 * @param manifests - Manifests of the two package folders.
 * @param names - Configured names.
 * @returns Success; `UsageError` (exit 2) naming each `package.json` with the old name.
 */
export const checkPackageNames = Effect.fn('layout.checkPackageNames')(
  function* (
    layout: MonorepoRun,
    outDir: string,
    manifests: PackageManifests,
    names: PackageNames,
  ) {
    const path = yield* Path.Path
    const sdkRecord = Option.getOrUndefined(manifests.sdk)?.targets.sdk
    const mcpRecord = Option.getOrUndefined(manifests.mcp)?.targets.mcp
    const sdk = yield* ownManifest(outDir, sdkRecord)
    const mcp = yield* ownManifest(layout.mcpOut, mcpRecord)
    const recorded = sdkRecord?.options['packageName']
    const found = oldName(
      names,
      sdk,
      mcp,
      typeof recorded === 'string' ? recorded : undefined,
    )
    if (!found) return
    const { old, wanted, key } = found
    const members = Option.match(layout.workspace, {
      onNone: () => [],
      onSome: (workspace) => workspace.members,
    })
    // The root can depend on the SDK too, and it is not a member.
    const root = yield* manifestIn('.')
    const files = new Set([
      ...[
        ['.', root] as const,
        [outDir, sdk] as const,
        [layout.mcpOut ?? outDir, mcp] as const,
      ].flatMap(([folder, file]) =>
        Option.exists(file, (manifest) => mentions(manifest, old))
          ? [path.join(folder, 'package.json')]
          : [],
      ),
      ...members
        .filter(({ manifest }) => mentions(manifest, old))
        .map(({ packageJson }) => path.normalize(packageJson)),
    ])
    return yield* new UsageError({
      detail: `"${key}" is "${wanted}", but these files still have "${old}": ${[...files].sort().join(', ')}. Rename it there, or set the key back.`,
    })
  },
)
