/**
 * Describes the monorepo at a root folder. The package manager is decided
 * first, and then only its own workspace file is read. A file that is missing
 * or cannot be read counts as absent, so a folder that is not a usable
 * monorepo gives none instead of a failure.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { readConventions } from './workspace.conventions'
import { readEntries, readMembers } from './workspace.entries'
import { readPackageManifest } from './workspace.manifest'
import { detectPackageManager, existsAtRoot } from './workspace.package-manager'
import type {
  TaskRunner,
  WorkspaceDeps,
  WorkspaceInfo,
} from './workspace.types'

/** Files that show a task runner is used, with the name shown to the user. */
const taskRunnerFiles: ReadonlyArray<readonly [string, TaskRunner]> = [
  ['turbo.json', 'Turbo'],
  ['nx.json', 'Nx'],
]

/**
 * Describe the monorepo at the root.
 * @param deps - Platform services and the root.
 * @returns The workspace, or none when it has no patterns or no members.
 */
export const inspectRoot = Effect.fn('Workspace.inspectRoot')(function* (
  deps: WorkspaceDeps,
) {
  const root = yield* readPackageManifest(deps, 'package.json')
  if (Option.isNone(root)) return Option.none<WorkspaceInfo>()
  const { manifest, packageManager: field } = root.value
  const packageManager = yield* detectPackageManager(deps, field)
  const entries = yield* readEntries(deps, packageManager, manifest)
  const members = yield* readMembers(deps, entries)
  if (members.length === 0) return Option.none<WorkspaceInfo>()
  const runners = yield* Effect.filter(taskRunnerFiles, ([file]) =>
    existsAtRoot(deps, file),
  )
  return Option.some<WorkspaceInfo>({
    packageManager,
    entries,
    members,
    taskRunners: runners.map(([, name]) => name),
    rootName: manifest.name,
    rootFolder: deps.path.basename(deps.root),
    conventions: yield* readConventions(deps, manifest, entries, members),
  })
})
