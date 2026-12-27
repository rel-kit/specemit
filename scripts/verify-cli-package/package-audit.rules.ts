/**
 * Pure rules of the package audit: what the tarball's file list and
 * `package.json` must satisfy, and which import specifiers count as declared
 * dependencies. No file system access, so each rule is checkable on its own
 * and `PackageAudit` only feeds them data read from the packed package.
 */
import { builtinModules } from 'node:module'
import {
  forbiddenFragments,
  requiredFiles,
  requiredFolders,
} from './verify.matrix'
import type { PackageManifest } from './package-audit.types'

/** Prefix of the bundled generator assets, which hold template projects with their own `src/`. */
const assets = 'dist/assets/'

/**
 * Normalize a `package.json` file reference to a tarball path.
 * @param target - A path such as `./dist/bin.js`.
 * @returns The same path as `npm pack` lists it (`dist/bin.js`).
 */
const tarPath = (target: string) => target.replace(/^\.\//, '')

/**
 * Find missing required files and forbidden paths.
 * @param files - Every path in the tarball.
 * @returns One line per problem.
 */
export const fileProblems = (files: ReadonlyArray<string>): string[] => {
  const present = new Set(files)
  const missing = requiredFiles
    .filter((file) => !present.has(file))
    .map((file) => `missing from the tarball: ${file}`)
  const empty = requiredFolders
    .filter((folder) => !files.some((file) => file.startsWith(folder)))
    .map((folder) => `no files under ${folder}`)
  const outside = files
    .filter(
      (file) =>
        !file.startsWith('dist/') &&
        !['package.json', 'README.md', 'LICENSE'].includes(file),
    )
    .map((file) => `unexpected file outside dist/: ${file}`)
  const forbidden = files
    .filter((file) => file.startsWith('dist/') && !file.startsWith(assets))
    .flatMap((file) =>
      forbiddenFragments
        .filter((fragment) => file.includes(fragment))
        .map((fragment) => `forbidden path (${fragment}): ${file}`),
    )
  const modules = files
    .filter((file) => file.includes('node_modules/'))
    .map((file) => `node_modules in the tarball: ${file}`)
  return [...missing, ...empty, ...outside, ...forbidden, ...modules]
}

/**
 * Check the packed `package.json` for things that break outside the workspace.
 * @param manifest - The decoded `package.json`.
 * @param files - Every path in the tarball.
 * @returns One line per problem.
 */
export const manifestProblems = (
  manifest: PackageManifest,
  files: ReadonlyArray<string>,
): string[] => {
  const present = new Set(files)
  const problems: string[] = []
  if (manifest.name !== 'specemit')
    problems.push(`package name is ${manifest.name}, expected specemit`)
  if (manifest.private === true)
    problems.push(
      'package.json has "private": true, so npm would refuse to publish it',
    )
  const bin = manifest.bin?.['specemit']
  if (bin === undefined || !present.has(tarPath(bin)))
    problems.push(`bin.specemit does not name a packed file: ${bin ?? 'unset'}`)
  const main = manifest.exports?.['.']
  const targets = typeof main === 'string' ? [main] : Object.values(main ?? {})
  for (const target of targets)
    if (!present.has(tarPath(target)))
      problems.push(`exports["."] names a file that is not packed: ${target}`)
  return [...problems, ...localSpecifiers(manifest)]
}

/**
 * Find dependency ranges that only make sense inside the monorepo.
 * @param manifest - The decoded `package.json`.
 * @returns One line per `workspace:`, `file:` or `link:` range.
 */
const localSpecifiers = (manifest: PackageManifest): string[] =>
  [
    manifest.dependencies,
    manifest.optionalDependencies,
    manifest.peerDependencies,
  ].flatMap((group) =>
    Object.entries(group ?? {})
      .filter(([, range]) => /^(workspace|file|link):/.test(range))
      .map(
        ([name, range]) => `dependency ${name} uses a local range: ${range}`,
      ),
  )

/**
 * Reduce an import specifier to its package name.
 * @param specifier - A bare specifier such as `@scope/name/sub`.
 * @returns `@scope/name`, or the first segment for an unscoped package.
 */
const packageName = (specifier: string): string => {
  const parts = specifier.split('/')
  return specifier.startsWith('@')
    ? `${parts[0]}/${parts[1]}`
    : parts[0] ?? specifier
}

/**
 * List imports that are neither built-ins, relative paths nor declared dependencies.
 * @param specifiers - Every import specifier found in the built files.
 * @param manifest - The decoded `package.json`.
 * @returns One line per undeclared package, sorted.
 */
export const undeclaredImports = (
  specifiers: Iterable<string>,
  manifest: PackageManifest,
): string[] => {
  const declared = new Set([
    ...Object.keys(manifest.dependencies ?? {}),
    ...Object.keys(manifest.optionalDependencies ?? {}),
    ...Object.keys(manifest.peerDependencies ?? {}),
  ])
  const builtins = new Set(builtinModules)
  const names = new Set(
    [...specifiers]
      .filter(
        (specifier) =>
          !specifier.startsWith('.') && !specifier.startsWith('node:'),
      )
      .map(packageName)
      .filter((name) => !builtins.has(name) && !declared.has(name)),
  )
  return [...names]
    .sort()
    .map((name) => `dist imports ${name}, which package.json does not declare`)
}
