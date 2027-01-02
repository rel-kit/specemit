/**
 * Pure change computation for `OutputWriter`: compare one target plan with the
 * previous manifest's record for that target and with the files present in its
 * folder. Files on disk the manifest does not list are unowned; owned files the
 * plan no longer produces are deleted; the rest are created, changed or
 * unchanged by hash, where an owned file whose bytes on disk differ from the
 * plan (edited or deleted by hand) is changed, so a re-run restores it. Plan paths are validated here so no target can write
 * outside its folder.
 */
import * as Option from 'effect/Option'
import { sha256 } from '@specemit/sdk-generator-shared/generator/artifact-workflows/hash'
import type { ManifestTargetRecord } from '../manifest/manifest.types'
import type { PlacedPlan, TargetDiff } from './output-writer.types'

/**
 * Whether a plan path stays inside its target folder.
 * @param path - Path from a target plan.
 * @returns `true` for a relative `/`-separated path without `.` or `..` segments.
 */
export const isSafeRelativePath = (path: string): boolean =>
  path !== '' &&
  !path.startsWith('/') &&
  !path.includes('\\') &&
  path
    .split('/')
    .every((segment) => segment !== '' && segment !== '.' && segment !== '..')

/**
 * Sort paths in code-point order, the order the manifest uses.
 * @param paths - Paths to sort.
 * @returns A sorted copy.
 */
export const sortPaths = (paths: Iterable<string>): Array<string> =>
  [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))

/**
 * Compare a plan with the previous manifest and the folder contents.
 * @param plan - Target plan; its paths must be safe (the caller checks).
 * @param previous - Previous manifest record for the target, if any.
 * @param onDisk - Files that may not be overwritten or left behind unnoticed: everything in the target folder in the default layout, the planned files that exist in the monorepo layout.
 * @param diskHashes - SHA-256 on disk of the owned files the plan still produces and that exist.
 * @returns The change set and unowned files, each list sorted.
 */
export const diffTarget = (
  plan: PlacedPlan,
  previous: Option.Option<ManifestTargetRecord>,
  onDisk: ReadonlyArray<string>,
  diskHashes: ReadonlyMap<string, string>,
): TargetDiff => {
  const owned = new Map(
    Option.match(previous, {
      onNone: () => [],
      onSome: (record) => record.files,
    }).map((file) => [file.path, file.sha256] as const),
  )
  const planned = new Map(
    plan.files.map((file) => [file.path, sha256(file.content)] as const),
  )
  const created: Array<string> = []
  const changed: Array<string> = []
  let unchanged = 0
  for (const [path, hash] of planned) {
    const before = owned.get(path)
    if (before === undefined) created.push(path)
    // A recorded file the user edited or deleted is rewritten, so the folder matches the manifest.
    else if (before !== hash || diskHashes.get(path) !== hash)
      changed.push(path)
    else unchanged++
  }
  return {
    target: plan.target,
    folder: plan.folder,
    created: sortPaths(created),
    changed: sortPaths(changed),
    deleted: sortPaths([...owned.keys()].filter((path) => !planned.has(path))),
    unchanged,
    unowned: sortPaths(onDisk.filter((path) => !owned.has(path))),
  }
}
