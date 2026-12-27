/**
 * Pure comparison of two tree snapshots, used for the Node-versus-Bun check
 * (paths and bytes) and for the re-run check (paths, bytes and modification
 * times). It reports every difference so a failure shows the full picture, not
 * just the first file.
 */
import type { TreeSnapshot } from './output-tree.types'

/** What a comparison looks at besides paths and hashes. */
export interface CompareOptions {
  /** Also require equal modification times (a re-run must not rewrite files). */
  readonly mtime: boolean
}

/**
 * List every difference between two snapshots.
 * @param left - The reference snapshot.
 * @param right - The snapshot compared against it.
 * @param options - Whether modification times must match too.
 * @returns One line per path only on one side, per differing hash and per differing time; empty when identical.
 */
export const differences = (
  left: TreeSnapshot,
  right: TreeSnapshot,
  options: CompareOptions,
): string[] => {
  const onlyLeft = [...left.keys()]
    .filter((file) => !right.has(file))
    .map((file) => `only in the first tree: ${file}`)
  const onlyRight = [...right.keys()]
    .filter((file) => !left.has(file))
    .map((file) => `only in the second tree: ${file}`)
  const changed = [...left.entries()].flatMap(([file, a]) => {
    const b = right.get(file)
    if (b === undefined) return []
    if (a.sha256 !== b.sha256)
      return [
        `bytes differ: ${file} (${a.sha256.slice(0, 12)} vs ${b.sha256.slice(0, 12)})`,
      ]
    if (options.mtime && a.mtimeMs !== b.mtimeMs)
      return [`rewritten with identical bytes: ${file}`]
    return []
  })
  return [...onlyLeft, ...onlyRight, ...changed]
}
