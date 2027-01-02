/**
 * The package folder questions of the monorepo setup. A folder can be used
 * when it is inside the monorepo, the workspace does not exclude it, it does
 * not overlap the other generated package, and it holds no package but the one
 * an earlier run put there. A folder is checked and saved as the one it really
 * is on disk, so a link or another spelling does not get past the checks.
 */
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Option from 'effect/Option'
import * as Path from 'effect/Path'
import type { CommandContext } from '../commands/context.types'
import { manifestIn } from '../layout/layout-options'
import { infoField } from '../manifest/manifest.build'
import { fold, folderOnDisk, isWithin, overlap } from '../services/folder-paths'
import { WorkingDirectory } from '../services/working-directory'
import { folderCoverage } from '../services/workspace.entries'
import { suggestFolders } from '../services/workspace.names'
import type { WorkspaceInfo } from '../services/workspace.types'
import { askUntilUsable } from './setup.ask'
import type {
  CheckedAnswer,
  PackageRole,
  PerPackage,
  SetupInput,
} from './setup.types'

/**
 * Whether a folder holds something the generated package cannot share it with.
 * @param role - Package that would go there.
 * @param folder - Folder relative to the root.
 * @returns The problem, or nothing; `ManifestInvalid` when the folder's manifest cannot be read.
 */
const occupied = Effect.fn('setup.occupied')(function* (
  role: PackageRole,
  folder: string,
) {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const absolute = path.resolve(yield* WorkingDirectory, folder)
  const info = yield* fs.stat(absolute).pipe(Effect.option)
  if (Option.exists(info, ({ type }) => type !== 'Directory'))
    return `${folder} is a file. Choose another folder.`
  const hasPackage = yield* fs
    .exists(path.join(absolute, 'package.json'))
    .pipe(Effect.orElseSucceed(() => false))
  if (!hasPackage) return undefined
  const own = Option.exists(
    yield* manifestIn(folder),
    ({ layout, targets }) =>
      layout === 'monorepo' &&
      targets[role]?.files.some((file) => file.path === 'package.json') ===
        true,
  )
  return own
    ? undefined
    : `${folder} already holds another package. Choose another folder.`
})

/**
 * Find the folder below the root that an answer names.
 * @param workspace - The monorepo.
 * @param answer - Folder as typed or configured.
 * @returns It relative to the real root with `/` separators, or nothing when it is the root, outside it or cannot be read.
 */
const folderBelowRoot = Effect.fn('setup.folderBelowRoot')(
  function* (workspace: WorkspaceInfo, answer: string) {
    const path = yield* Path.Path
    const deps = { fs: yield* FileSystem.FileSystem, path }
    const typedRoot = path.resolve(yield* WorkingDirectory)
    const typed = path.resolve(typedRoot, answer.trim())
    if (typed === typedRoot || !isWithin(path, typed, typedRoot))
      return undefined
    const root = yield* deps.fs.realPath(typedRoot)
    const folder = yield* folderOnDisk(
      deps,
      root,
      path.relative(typedRoot, typed),
    )
    if (folder === root || !isWithin(path, folder, root)) return undefined
    const onDisk = path.relative(root, folder).split(path.sep).join('/')
    const asTyped = path.relative(typedRoot, typed).split(path.sep).join('/')
    // When the workspace declares another spelling than the disk has, its own is kept.
    return fold(asTyped) === fold(onDisk) &&
      folderCoverage(workspace.entries, asTyped) === 'covered'
      ? asTyped
      : onDisk
  },
  Effect.orElseSucceed(() => undefined),
)

/**
 * Check a package folder.
 * @param workspace - The monorepo.
 * @param role - Package that goes there.
 * @param answer - Folder as typed or configured.
 * @param sdkFolder - Folder of the SDK package, when the MCP package's is checked.
 * @returns The folder as `./<path>` and why it cannot be used, if so.
 */
const checkFolder = Effect.fn('setup.checkFolder')(function* (
  workspace: WorkspaceInfo,
  role: PackageRole,
  answer: string,
  sdkFolder: string | undefined,
) {
  const relative = yield* folderBelowRoot(workspace, answer)
  if (relative === undefined)
    return {
      value: answer,
      problem: `${answer} is not a folder below the monorepo root. Choose another folder.`,
    } satisfies CheckedAnswer
  const value = `./${relative}`
  if (folderCoverage(workspace.entries, relative) === 'excluded')
    return {
      value,
      problem: `The workspace excludes ${value}. Choose another folder.`,
    } satisfies CheckedAnswer
  if (sdkFolder !== undefined) {
    const path = yield* Path.Path
    const root = yield* WorkingDirectory
    const shared = yield* overlap(
      { fs: yield* FileSystem.FileSystem, path },
      path.resolve(root, value),
      path.resolve(root, sdkFolder),
    ).pipe(Effect.orElseSucceed(() => true))
    if (shared)
      return {
        value,
        problem: `${value} overlaps the SDK package in ${sdkFolder}. Choose another folder.`,
      } satisfies CheckedAnswer
  }
  return {
    value,
    problem: yield* occupied(role, value),
  } satisfies CheckedAnswer
})

/**
 * Ask where the generated packages go.
 * @param input - Monorepo, specification and targets.
 * @param context - Command context. `--out` and folders saved for the monorepo layout are not asked for; `out` of the default layout is another kind of folder, so it is not reused.
 * @returns Both folders; `UsageError` (exit 2) when `--out` cannot be used.
 */
export const askFolders = Effect.fn('setup.askFolders')(function* (
  { workspace, loaded, targets }: SetupInput,
  { flags, config }: CommandContext,
) {
  const title = infoField(loaded.canonical.document.info, 'title')
  const suggested = suggestFolders(workspace, title)
  const saved = config.layout === 'monorepo' ? config.out : undefined
  const sdk = yield* askUntilUsable({
    prompt: {
      id: 'out',
      label: 'SDK package folder',
      flag: '--out',
      configKey: 'out',
      message: 'Folder for the SDK package?',
      initialValue: suggested.sdk,
    },
    supplied: Option.getOrElse(flags.out, () => saved),
    fromFlag: Option.isSome(flags.out),
    check: (answer) => checkFolder(workspace, 'sdk', answer, undefined),
  })
  const mcp = targets.includes('mcp')
    ? yield* askUntilUsable({
        prompt: {
          id: 'mcp.out',
          label: 'MCP package folder',
          flag: 'mcp.out',
          configKey: 'mcp.out',
          message: 'Folder for the MCP server package?',
          initialValue: suggested.mcp,
        },
        supplied: config.mcp?.out,
        check: (answer) => checkFolder(workspace, 'mcp', answer, sdk),
      })
    : undefined
  return { sdk, mcp } satisfies PerPackage
})
