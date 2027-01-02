/**
 * Builds `WorkspaceInfo` values in memory for specs of the pure name rules,
 * where only the root, the member names and the packages folder matter.
 */
import * as Option from 'effect/Option'
import type {
  PackageManifest,
  WorkspaceInfo,
} from '../../src/services/workspace.types'
import type { WorkspaceParts } from './workspace.types'

/** A `package.json` that declares nothing. */
const emptyManifest: PackageManifest = {
  name: Option.none(),
  scripts: {},
  groups: {
    dependencies: {},
    devDependencies: {},
    peerDependencies: {},
    optionalDependencies: {},
  },
  workspaces: [],
  hasPrettierKey: false,
}

/**
 * Build a workspace from the parts a spec cares about.
 * @param parts - Root name, root folder, member names and packages folder.
 * @returns A Bun workspace with those parts and no other conventions.
 */
export const workspaceWith = (parts: WorkspaceParts): WorkspaceInfo => ({
  packageManager: { name: 'bun', dependencyRange: 'workspace:*' },
  entries: ['packages/*'],
  members: (parts.members ?? []).map((name, index) => ({
    folder: `packages/member-${index}`,
    name,
    packageJson: `packages/member-${index}/package.json`,
    manifest: emptyManifest,
  })),
  taskRunners: [],
  rootName: Option.fromNullishOr(parts.rootName),
  rootFolder: parts.rootFolder ?? 'repository',
  conventions: {
    packagesFolder: parts.packagesFolder ?? 'packages',
    typeCheckScript: Option.none(),
    typescriptVersion: Option.none(),
    usesPrettier: false,
  },
})
