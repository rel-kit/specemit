/**
 * Workspace patterns: reading them from the one file the package manager uses,
 * matching folders against them and finding the member packages. Patterns are
 * matched with `picomatch` against a folder's `package.json`, the way the
 * package managers do it, so `packages/**` also covers `packages` itself.
 * `node_modules`, hidden folders and linked folders are never searched.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import picomatch from 'picomatch'
import { isScalar, isSeq, parseDocument } from 'yaml'
import { readOptionalText, readPackageManifest } from './workspace.manifest'
import { pnpmWorkspaceFile } from './workspace.package-manager'
import type {
  FolderCoverage,
  PackageManager,
  PackageManifest,
  WorkspaceDeps,
  WorkspaceMember,
} from './workspace.types'

/** Folders read at the same time while searching for members. */
const searchConcurrency = 8

/**
 * Drop a leading `./` and trailing slashes from a folder or pattern.
 * @param value - Folder or pattern as written.
 * @returns The plain form used for matching.
 */
export const normalizeFolder = (value: string): string =>
  value.replace(/^(?:\.\/+)+/, '').replace(/\/+$/, '')

/**
 * Split patterns into inclusions and exclusions.
 * @param entries - Patterns as declared.
 * @returns Both lists without the `!`; patterns for the root itself or a parent folder are dropped.
 */
const splitEntries = (entries: ReadonlyArray<string>) => {
  const usable = (pattern: string) =>
    pattern !== '' && pattern !== '.' && !pattern.startsWith('..')
  return {
    included: entries
      .filter((entry) => !entry.startsWith('!'))
      .map((entry) => normalizeFolder(entry))
      .filter(usable),
    excluded: entries
      .filter((entry) => entry.startsWith('!'))
      .map((entry) => normalizeFolder(entry.slice(1)))
      .filter(usable),
  }
}

/**
 * Whether any pattern matches a folder.
 * @param patterns - Patterns without `!`.
 * @param folder - Folder relative to the root.
 * @returns `true` when the folder's `package.json` matches one of them.
 */
const matchesAny = (patterns: ReadonlyArray<string>, folder: string) =>
  patterns.some((pattern) =>
    picomatch.isMatch(`${folder}/package.json`, `${pattern}/package.json`),
  )

/**
 * Decide whether the workspace includes a folder.
 * @param entries - Patterns as declared.
 * @param folder - Folder relative to the root.
 * @returns `excluded` when a `!` pattern matches, whatever else does.
 */
export const folderCoverage = (
  entries: ReadonlyArray<string>,
  folder: string,
): FolderCoverage => {
  const { included, excluded } = splitEntries(entries)
  const plain = normalizeFolder(folder)
  if (matchesAny(excluded, plain)) return 'excluded'
  return matchesAny(included, plain) ? 'covered' : 'uncovered'
}

/**
 * Read `packages` from the text of a `pnpm-workspace.yaml`.
 * @param text - File contents.
 * @returns The patterns; empty for a settings-only or invalid file.
 */
const pnpmEntries = (text: string): ReadonlyArray<string> => {
  const document = parseDocument(text)
  const packages = document.errors.length > 0 ? null : document.get('packages')
  // Nodes are read directly: converting the whole document throws on an alias without an anchor.
  return isSeq(packages)
    ? packages.items
        .map((item) => (isScalar(item) ? item.value : null))
        .filter((value): value is string => typeof value === 'string')
    : []
}

/**
 * Read the workspace patterns the package manager uses.
 * @param deps - Platform services and the root.
 * @param manager - Package manager in use.
 * @param manifest - Root `package.json`.
 * @returns The patterns as declared; empty when there is no workspace.
 */
export const readEntries = Effect.fn('Workspace.readEntries')(function* (
  deps: WorkspaceDeps,
  manager: PackageManager,
  manifest: PackageManifest,
) {
  if (manager.name !== 'pnpm') return manifest.workspaces
  const text = yield* readOptionalText(deps, pnpmWorkspaceFile)
  return Option.match(text, { onNone: () => [], onSome: pnpmEntries })
})

/**
 * List the folders directly inside some folders.
 * @param deps - Platform services and the root.
 * @param folders - Folders relative to the root; `''` is the root.
 * @returns Their subfolders, without `node_modules`, hidden and linked ones. Linked folders are skipped because they can form a loop.
 */
const subfolders = (deps: WorkspaceDeps, folders: ReadonlyArray<string>) =>
  Effect.forEach(
    folders,
    Effect.fn('Workspace.subfolders')(function* (folder: string) {
      const names = yield* deps.fs
        .readDirectory(deps.path.join(deps.root, folder))
        .pipe(Effect.orElseSucceed(() => []))
      const candidates = names
        .filter((name) => name !== 'node_modules' && !name.startsWith('.'))
        .map((name) => (folder === '' ? name : `${folder}/${name}`))
      return yield* Effect.filter(candidates, (candidate) => {
        const absolute = deps.path.join(deps.root, candidate)
        return Effect.gen(function* () {
          const info = yield* deps.fs.stat(absolute)
          if (info.type !== 'Directory') return false
          // Reading a link only succeeds for links.
          return Option.isNone(
            yield* deps.fs.readLink(absolute).pipe(Effect.option),
          )
        }).pipe(Effect.orElseSucceed(() => false))
      })
    }),
    { concurrency: searchConcurrency },
  ).pipe(Effect.map((lists) => lists.flat()))

/**
 * List the folders a pattern could match.
 * @param deps - Platform services and the root.
 * @param pattern - Pattern without `!`.
 * @returns Every folder from the pattern's fixed part down to its depth, or to the bottom for `**`.
 */
const candidateFolders = Effect.fn('Workspace.candidates')(function* (
  deps: WorkspaceDeps,
  pattern: string,
) {
  const { base, glob } = picomatch.scan(pattern)
  const levels = glob.includes('**')
    ? Number.POSITIVE_INFINITY
    : glob.split('/').filter((part) => part !== '').length
  const found = [base]
  let level = [base]
  for (let depth = 0; depth < levels && level.length > 0; depth += 1) {
    level = yield* subfolders(deps, level)
    found.push(...level)
  }
  return found
})

/**
 * Find the workspace's member packages.
 * @param deps - Platform services and the root.
 * @param entries - Patterns as declared.
 * @returns Covered folders with a named `package.json`, sorted by folder.
 */
export const readMembers = Effect.fn('Workspace.readMembers')(function* (
  deps: WorkspaceDeps,
  entries: ReadonlyArray<string>,
) {
  const lists = yield* Effect.forEach(
    splitEntries(entries).included,
    (pattern) => candidateFolders(deps, pattern),
  )
  const folders = [...new Set(lists.flat())]
    .filter((folder) => folder !== '')
    .filter((folder) => folderCoverage(entries, folder) === 'covered')
    .sort()
  const members = yield* Effect.forEach(
    folders,
    Effect.fn('Workspace.readMember')(function* (folder: string) {
      const packageJson = `${folder}/package.json`
      const found = yield* readPackageManifest(deps, packageJson)
      return Option.flatMap(found, ({ manifest }) =>
        Option.map(
          manifest.name,
          (name): WorkspaceMember => ({ folder, name, packageJson, manifest }),
        ),
      )
    }),
    { concurrency: searchConcurrency },
  )
  return members.flatMap((member) => Option.toArray(member))
})
