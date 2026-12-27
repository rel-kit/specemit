/**
 * The services `PreviewSite` captures when its Layer is built: the compose
 * dependencies plus the process spawner and stdio the engine runs with.
 */
import type { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import type * as Stdio from 'effect/Stdio'
import type { PreviewDeps } from './preview.types'

/** Everything `PreviewSite` needs. */
export type PreviewSiteDeps = PreviewDeps & {
  /** Runs Blume and the install command. */
  readonly spawner: ChildProcessSpawner['Service']
  /** Receives Blume's output on stderr. */
  readonly stdio: Stdio.Stdio
}
