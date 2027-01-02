/** Types for the folder comparisons in `folder-paths.ts`. */
import type * as FileSystem from 'effect/FileSystem'
import type * as Path from 'effect/Path'

/** Platform services that resolve and compare paths. */
export type PathDeps = {
  /** Platform file system. */
  readonly fs: FileSystem.FileSystem
  /** Platform path service. */
  readonly path: Path.Path
}
