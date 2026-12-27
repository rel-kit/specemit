import type * as Effect from 'effect/Effect'
import type { ArtifactFile } from './generator/artifact-workflows/types'
import type { ArtifactWorkflowError } from './generator/artifact-workflows/core'

/** Static compiler verification supplied by the owning application, never by a portable adapter. */
export interface VerificationServiceShape {
  /**
   * Verify trusted generated files in an owned temporary directory.
   * @param files - Generated project files with validated relative paths.
   * @returns A lazy effect that succeeds after compilation or fails with a stable workflow error.
   * @remarks Implementations must terminate compiler children and remove resources on interruption.
   */
  readonly verify: (
    files: readonly ArtifactFile[],
  ) => Effect.Effect<void, ArtifactWorkflowError>
}
