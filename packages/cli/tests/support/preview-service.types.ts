/** Types for `preview-service.ts`: what a spec replaces under `PreviewSite`. */
import type * as FileSystem from 'effect/FileSystem'
import type * as Layer from 'effect/Layer'
import type { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'

/** How the service under test differs from the real one. */
export type PreviewServiceOptions = {
  /**
   * Replaces file system operations.
   * @param fs - Node's file system, to pass other calls on to.
   */
  readonly replaceFs?: (
    fs: FileSystem.FileSystem,
  ) => Partial<FileSystem.FileSystem>
  /** Starts the browser command; by default no command is found. */
  readonly spawner?: Layer.Layer<ChildProcessSpawner>
  /** Receives the warnings the preview shows. */
  readonly warnings?: Array<string>
}
