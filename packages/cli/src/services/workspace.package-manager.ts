/**
 * Decides which package manager a repository uses, before any workspace file
 * is read, because each manager reads only its own. The order is the
 * `packageManager` field, then the lockfile, then `pnpm-workspace.yaml`, then
 * npm. Yarn 1 and later Yarn need different dependency forms, so a Yarn
 * without a declared version is told apart by the files only later Yarn writes.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { readOptionalText } from './workspace.manifest'
import type {
  PackageManager,
  PackageManagerName,
  WorkspaceDeps,
} from './workspace.types'

/** File that declares a pnpm workspace. */
export const pnpmWorkspaceFile = 'pnpm-workspace.yaml'

/** Files that point to a package manager, strongest evidence first. */
const evidence: ReadonlyArray<readonly [string, PackageManagerName]> = [
  ['pnpm-lock.yaml', 'pnpm'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
  ['yarn.lock', 'yarn'],
  ['package-lock.json', 'npm'],
  ['npm-shrinkwrap.json', 'npm'],
  [pnpmWorkspaceFile, 'pnpm'],
]

/** Name and optional major version of a `packageManager` field such as `yarn@4.5.0+sha512.…`. */
const packageManagerField = /^(pnpm|npm|yarn|bun)(?:@(\d+))?/

/**
 * Whether a file exists at the root.
 * @param deps - Platform services and the root.
 * @param file - Path relative to the root.
 * @returns `false` also when the check itself fails.
 */
export const existsAtRoot = (deps: WorkspaceDeps, file: string) =>
  deps.fs
    .exists(deps.path.join(deps.root, file))
    .pipe(Effect.orElseSucceed(() => false))

/**
 * Read the `packageManager` field.
 * @param field - Its value in the root `package.json`, if any.
 * @returns The manager and its major version when declared; none for a missing field or another manager.
 */
const parseField = (field: Option.Option<string>) =>
  Option.flatMapNullishOr(field, (value) => {
    const [, name, major] = packageManagerField.exec(value) ?? []
    return name === undefined
      ? undefined
      : {
          // The expression only captures these four names.
          name: name as PackageManagerName,
          major:
            major === undefined ? Option.none() : Option.some(Number(major)),
        }
  })

/**
 * Find the package manager from the files at the root.
 * @param deps - Platform services and the root.
 * @returns The manager of the first file found, or npm.
 */
const fromFiles = Effect.fn('Workspace.managerFromFiles')(function* (
  deps: WorkspaceDeps,
) {
  for (const [file, name] of evidence)
    if (yield* existsAtRoot(deps, file)) return name
  return 'npm' as const
})

/**
 * Tell Yarn 1 from later versions when no version is declared.
 * @param deps - Platform services and the root.
 * @returns `true` for Yarn 1: no `.yarnrc.yml`, and a lockfile without the `__metadata:` block.
 */
const isClassicYarn = Effect.fn('Workspace.isClassicYarn')(function* (
  deps: WorkspaceDeps,
) {
  if (yield* existsAtRoot(deps, '.yarnrc.yml')) return false
  const lockfile = yield* readOptionalText(deps, 'yarn.lock')
  return !Option.exists(lockfile, (text) => /^__metadata:/m.test(text))
})

/**
 * Decide which package manager the repository uses.
 * @param deps - Platform services and the root.
 * @param field - `packageManager` in the root `package.json`, if any.
 * @returns The manager with the dependency form it accepts; never fails.
 */
export const detectPackageManager = Effect.fn('Workspace.detectManager')(
  function* (deps: WorkspaceDeps, field: Option.Option<string>) {
    const declared = parseField(field)
    const name = Option.isSome(declared)
      ? declared.value.name
      : yield* fromFiles(deps)
    if (name === 'npm')
      return { name, dependencyRange: '*' } satisfies PackageManager
    if (name !== 'yarn')
      return { name, dependencyRange: 'workspace:*' } satisfies PackageManager
    const major = Option.flatMap(declared, (value) => value.major)
    const classic = Option.isSome(major)
      ? major.value < 2
      : yield* isClassicYarn(deps)
    return {
      name,
      dependencyRange: classic ? '*' : 'workspace:*',
    } satisfies PackageManager
  },
)
