/** Types for the `PreviewProject` service. */
import type * as Effect from 'effect/Effect'
import type * as Scope from 'effect/Scope'
import type { CommandFailed, OutputFailed } from './capture.errors'
import type { ProjectPaths } from './capture.types'

/** Prepares the project the preview serves. */
export interface PreviewProjectShape {
  /** Absolute repository root, where the outputs are published. */
  readonly repository: string

  /**
   * Build the CLI, create the temporary project and generate every target into it.
   * @returns The project paths; the temporary folder (and the git-ignored `build/` folder, when this run created it) is removed when the scope closes.
   */
  readonly prepare: () => Effect.Effect<
    ProjectPaths,
    CommandFailed | OutputFailed,
    Scope.Scope
  >
}
