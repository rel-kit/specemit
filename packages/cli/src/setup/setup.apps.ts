/**
 * Asks which packages of the monorepo will use the SDK and prepares the
 * `package.json` edit of each one. Only files the user picks are edited, and a
 * dependency that is already there in another form is replaced only on a yes.
 */
import * as Effect from 'effect/Effect'
import { Prompter } from '../services/prompter.service'
import { normalizeFolder } from '../services/workspace.entries'
import { Workspace } from '../services/workspace.service'
import type {
  FileEdit,
  WorkspaceInfo,
  WorkspaceMember,
} from '../services/workspace.types'

/**
 * Prepare one picked package.
 * @param workspace - The monorepo.
 * @param member - Package that will use the SDK.
 * @param sdkName - Name of the SDK package.
 * @returns The edit; empty when the dependency is right already or the user keeps the one that is there.
 */
const prepareApp = Effect.fn('setup.prepareApp')(function* (
  workspace: WorkspaceInfo,
  member: WorkspaceMember,
  sdkName: string,
) {
  const found = yield* (yield* Workspace).prepareDependency(
    workspace,
    member,
    sdkName,
  )
  if (found.kind === 'unchanged') return []
  if (found.kind === 'add') return [found.edit]
  const range = workspace.packageManager.dependencyRange
  const replace = yield* (yield* Prompter).confirm({
    id: `replace.${member.folder}`,
    label: 'permission to replace a dependency',
    flag: member.packageJson,
    message: `${member.packageJson} lists ${sdkName} ${found.version} in ${found.group}. Replace it with ${range} in dependencies?`,
    initialValue: false,
  })
  return replace ? [found.edit] : []
})

/**
 * Ask which packages will use the SDK.
 * @param workspace - The monorepo.
 * @param sdkName - Name of the SDK package.
 * @param generated - Folders of the generated packages, which are not offered.
 * @returns The prepared edits; empty when nothing is picked or no other package exists.
 */
export const askApps = Effect.fn('setup.askApps')(function* (
  workspace: WorkspaceInfo,
  sdkName: string,
  generated: ReadonlyArray<string>,
) {
  const own = generated.map((folder) => normalizeFolder(folder))
  const members = workspace.members.filter(
    ({ folder }) => !own.includes(folder),
  )
  if (members.length === 0) return []
  const picked = yield* (yield* Prompter).multiselect({
    id: 'apps',
    label: 'packages that use the SDK',
    flag: 'their package.json',
    message: `Which packages will use ${sdkName}? It is added to their dependencies.`,
    options: members.map(({ folder, name }) => ({
      value: folder,
      label: folder,
      hint: name,
    })),
    allowEmpty: true,
  })
  const edits = yield* Effect.forEach(
    members.filter(({ folder }) => picked.includes(folder)),
    (member) => prepareApp(workspace, member, sdkName),
  )
  return edits.flat() satisfies ReadonlyArray<FileEdit>
})
