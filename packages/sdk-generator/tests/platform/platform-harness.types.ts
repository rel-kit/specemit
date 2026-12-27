/**
 * Shapes compared by the platform specs in this folder: a file tree reduced to
 * relative paths and content hashes, and one generated target's comparable
 * outcome. Equal values mean equal paths and bytes.
 */

/** One generated file, identified by its relative path and SHA-256 of its bytes. */
export interface TreeEntry {
  /** Path relative to the output root, with `/` separators. */
  readonly path: string

  /** Lower-case hex SHA-256 of the exact file bytes. */
  readonly sha256: string
}

/** A generated target's comparable result: its files, or its stable failure. */
export type TargetOutcome =
  | {
      /** Generation succeeded. */
      readonly kind: 'files'

      /** Generated files sorted by path. */
      readonly files: readonly TreeEntry[]
    }
  | {
      /** Generation failed with a typed error. */
      readonly kind: 'failure'

      /** The error's tag and, when present, its stable code. */
      readonly error: string
    }
