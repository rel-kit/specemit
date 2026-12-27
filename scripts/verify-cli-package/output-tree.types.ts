/** Types for the `OutputTree` service and its comparison rules. */
import type * as Effect from 'effect/Effect'
import type { OutputFailed } from './verify.errors'

/** What identifies one file in a tree. */
export interface FileFingerprint {
  /** Lower-case hex SHA-256 of the file's bytes. */
  readonly sha256: string
  /** Modification time in milliseconds, used to prove a re-run wrote nothing. */
  readonly mtimeMs: number
}

/** Every file under a folder, keyed by `/`-separated relative path, in path order. */
export type TreeSnapshot = ReadonlyMap<string, FileFingerprint>

/** Reads output folders and checks them against their manifest. */
export interface OutputTreeShape {
  /**
   * Fingerprint every file under a folder.
   * @param directory - Absolute folder.
   * @returns The snapshot; fails with `OutputFailed` when a file cannot be read.
   */
  readonly snapshot: (
    directory: string,
  ) => Effect.Effect<TreeSnapshot, OutputFailed>

  /**
   * Compare a folder's snapshot with the `specemit.manifest.json` in it.
   * @param directory - Absolute output folder.
   * @param snapshot - The folder's snapshot.
   * @returns One line per problem: an unlisted file, a listed file that is missing or a hash that differs. Empty when every file matches.
   */
  readonly manifestProblems: (
    directory: string,
    snapshot: TreeSnapshot,
  ) => Effect.Effect<ReadonlyArray<string>, OutputFailed>
}
