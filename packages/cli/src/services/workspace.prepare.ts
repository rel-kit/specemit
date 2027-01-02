/**
 * Prepares and writes the changes a setup makes to files the user owns. The
 * two `prepare` functions read a file and return its new text in a `FileEdit`
 * without writing. `writeEdit` puts one edit in place through a temporary file
 * beside the target, so a failure leaves the old file complete.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { OutputWriteFailed } from '../errors'
import {
  addPackageJsonEntries,
  addPnpmEntries,
  setDependency,
} from './workspace.edit'
import { folderCoverage, normalizeFolder } from './workspace.entries'
import { dependencyGroups } from './workspace.manifest'
import { pnpmWorkspaceFile } from './workspace.package-manager'
import type {
  DependencyEdit,
  FileEdit,
  WorkspaceDeps,
  WorkspaceInfo,
  WorkspaceMember,
} from './workspace.types'

/**
 * Read a file that is about to be edited.
 * @param deps - Platform services and the root.
 * @param file - Path relative to the root.
 * @returns Its text; `OutputWriteFailed` naming the file when it cannot be read.
 */
const readForEdit = (deps: WorkspaceDeps, file: string) =>
  deps.fs
    .readFileString(deps.path.join(deps.root, file))
    .pipe(
      Effect.mapError(
        (error) => new OutputWriteFailed({ path: file, detail: error.message }),
      ),
    )

/**
 * Prepare the workspace declaration for new package folders.
 * @param deps - Platform services and the root.
 * @param workspace - Result of `inspect`.
 * @param folders - Package folders relative to the root.
 * @returns The edit, or none when nothing has to be added. An excluded folder is skipped, because a pattern cannot bring it back; callers refuse it first.
 */
export const prepareEntries = Effect.fn('Workspace.prepareEntries')(function* (
  deps: WorkspaceDeps,
  workspace: WorkspaceInfo,
  folders: ReadonlyArray<string>,
) {
  const missing = [
    ...new Set(folders.map((folder) => normalizeFolder(folder))),
  ].filter(
    (folder) => folderCoverage(workspace.entries, folder) === 'uncovered',
  )
  if (missing.length === 0) return Option.none<FileEdit>()
  const pnpm = workspace.packageManager.name === 'pnpm'
  const file = pnpm ? pnpmWorkspaceFile : 'package.json'
  const text = yield* readForEdit(deps, file)
  const content = pnpm
    ? addPnpmEntries(text, missing)
    : addPackageJsonEntries(text, missing)
  if (Option.isNone(content))
    return yield* new OutputWriteFailed({
      path: file,
      detail: `its workspace list cannot be edited; add ${missing.join(', ')} by hand`,
    })
  return Option.some<FileEdit>({ path: file, content: content.value })
})

/**
 * Prepare one member's dependency on a workspace package.
 * @param deps - Platform services and the root.
 * @param workspace - Result of `inspect`.
 * @param member - Member that will use the package.
 * @param packageName - Package to depend on.
 * @returns Whether the entry is right, new or different, with the edit for the last two.
 */
export const prepareDependency = Effect.fn('Workspace.prepareDependency')(
  function* (
    deps: WorkspaceDeps,
    workspace: WorkspaceInfo,
    member: WorkspaceMember,
    packageName: string,
  ) {
    const range = workspace.packageManager.dependencyRange
    const { groups } = member.manifest
    if (groups.dependencies[packageName] === range)
      return { kind: 'unchanged' } satisfies DependencyEdit
    const text = yield* readForEdit(deps, member.packageJson)
    const group = Option.fromNullishOr(
      dependencyGroups.find((name) => groups[name][packageName] !== undefined),
    )
    const edit: FileEdit = {
      path: member.packageJson,
      content: setDependency(text, packageName, range, group),
    }
    if (Option.isNone(group))
      return { kind: 'add', edit } satisfies DependencyEdit
    return {
      kind: 'replace',
      group: group.value,
      version: groups[group.value][packageName] ?? '',
      edit,
    } satisfies DependencyEdit
  },
)

/**
 * Write one edit through a temporary file in the same folder.
 * @param deps - Platform services and the root.
 * @param edit - Prepared edit.
 * @returns Completion; the temporary file is removed on failure or interruption.
 */
export const writeEdit = (deps: WorkspaceDeps, edit: FileEdit) => {
  const target = deps.path.join(deps.root, edit.path)
  return Effect.gen(function* () {
    const folder = yield* deps.fs.makeTempDirectoryScoped({
      directory: deps.path.dirname(target),
      prefix: '.specemit-edit-',
    })
    const staged = deps.path.join(folder, 'content')
    yield* deps.fs.writeFileString(staged, edit.content)
    yield* deps.fs.rename(staged, target)
  }).pipe(
    Effect.scoped,
    Effect.mapError(
      (error) =>
        new OutputWriteFailed({ path: edit.path, detail: error.message }),
    ),
  )
}
