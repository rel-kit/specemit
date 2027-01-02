/**
 * Suggests folders and package names for the packages a monorepo setup
 * generates (design decisions 4 and 5). The folder comes from the title of
 * the specification or collection, and the second part of the package name is
 * always the last part of the chosen folder, so the two agree. Names go
 * through the generator's own normalization, so a proposed name is the one the
 * generated `package.json` holds. Pure and synchronous.
 */
import * as Option from 'effect/Option'
import { normalizePackageName } from '@specemit/sdk-generator-core/generator/generate/packageName'
import { mostCommon } from './workspace.conventions'
import type { PackageFolders, WorkspaceInfo } from './workspace.types'

/** Folder name used when the title leaves nothing. */
const fallbackFolder = 'api'

/** Scope used when neither a package name nor the root folder gives one. */
const fallbackScope = 'workspace'

/** Longest folder name taken from a title. */
const folderNameLimit = 60

/** A version part after the first number: `.1` or `.x`. */
const minorParts = String.raw`\.(?:\d+|x)`

/** The pre-release that may end a version, such as `-beta` or `-rc.1`. */
const preRelease = String.raw`(?:[-.]?(?:alpha|beta|canary|dev|next|pre|preview|rc|snapshot)(?:[-.]?\d+)*)?`

/** A format word with the version that may follow it, such as `OpenAPI 3`. */
const formatWords = new RegExp(
  String.raw`(?<![a-z0-9])(?:swagger|openapi|postman|collection)(?:\s+v?\d+(?:${minorParts})*${preRelease})?(?![a-z0-9])`,
  'g',
)

/** A version number: `v2`, `3.0.x` or `v1.2.3-rc.1`. A plain number such as `51` is part of the name. */
const versionNumbers = new RegExp(
  String.raw`(?<![a-z0-9.])(?:v\d+(?:${minorParts})*|\d+(?:${minorParts})+)${preRelease}(?![a-z0-9])`,
  'g',
)

/**
 * Turn a title into a folder name.
 * @param title - Title of the specification or collection, if it has one.
 * @returns The title as a slug without format words and version numbers, or `api` when nothing is left.
 */
export const folderNameFromTitle = (title: string | undefined): string => {
  const slug = (title ?? '')
    .normalize('NFKD')
    // Decomposed accents are dropped, so `é` stays `e` instead of splitting the word.
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(formatWords, ' ')
    .replace(versionNumbers, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, folderNameLimit)
    .replace(/-+$/, '')
  return slug === '' ? fallbackFolder : slug
}

/**
 * Suggest the folders of the generated packages.
 * @param workspace - The monorepo.
 * @param title - Title of the specification or collection, if it has one.
 * @returns Both folders with a leading `./`, in the folder where the repository keeps its packages.
 */
export const suggestFolders = (
  workspace: WorkspaceInfo,
  title: string | undefined,
): PackageFolders => {
  const parent = `./${workspace.conventions.packagesFolder}`
  return {
    sdk: `${parent}/${folderNameFromTitle(title)}`,
    mcp: `${parent}/mcp`,
  }
}

/**
 * Read the scope of a package name.
 * @param name - Package name.
 * @returns The scope without `@`, or none for a name without one.
 */
const scopeOf = (name: string): Option.Option<string> =>
  Option.fromNullishOr(/^@([^/]+)\//.exec(name)?.[1])

/**
 * Turn a plain name into a valid scope.
 * @param name - Root package or folder name.
 * @returns The scope without `@`, or none when no usable character is left.
 */
const asScope = (name: string): Option.Option<string> =>
  Option.some(
    normalizePackageName(name.replace(/[@/]+/g, '-')).replace(/^[._~-]+/, ''),
  ).pipe(Option.filter((scope) => scope !== ''))

/**
 * Find the scope for the generated packages.
 * @param workspace - The monorepo.
 * @returns The root package's scope, else the one most members share, else the root package's name, else the root folder's name, without `@`.
 */
const workspaceScope = (workspace: WorkspaceInfo): string => {
  const { rootName, rootFolder, members } = workspace
  const memberScopes = members.flatMap(({ name }) =>
    Option.toArray(scopeOf(name)),
  )
  return Option.flatMap(rootName, scopeOf).pipe(
    Option.orElse(() => mostCommon(memberScopes)),
    Option.orElse(() => Option.flatMap(rootName, asScope)),
    Option.orElse(() => asScope(rootFolder)),
    Option.getOrElse(() => fallbackScope),
  )
}

/**
 * Turn a folder path into the second part of a package name.
 * @param folder - The package folder the user chose.
 * @returns The last part of the folder without characters npm refuses there, or `api` when nothing is left.
 */
const packageNameFromFolder = (folder: string): string => {
  const parts = folder.split('/').filter((part) => part !== '' && part !== '.')
  const last = (parts.at(-1) ?? '').replace(/[@~]+/g, '-')
  const name = normalizePackageName(last).replace(/^[.-]+/, '')
  return name === '' ? fallbackFolder : name
}

/**
 * Propose the name of a generated package.
 * @param workspace - The monorepo.
 * @param folder - The package folder the user chose.
 * @returns `@<scope>/<last part of the folder>`, normalized.
 */
export const proposePackageName = (
  workspace: WorkspaceInfo,
  folder: string,
): string =>
  normalizePackageName(
    `@${workspaceScope(workspace)}/${packageNameFromFolder(folder)}`,
  )
