import type * as Effect from 'effect/Effect'

import type { GeneratedArtifactManifest } from '../generate/artifacts'
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import type { ArtifactWriteError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'

/**
 * Sequential output replacement and cleanup capability; dry runs perform no mutations.
 */
export interface ArtifactWriterServiceShape {
  /**
   * Remove the configured output directory recursively before replacement.
   * @param config - Resolved generator options, including callbacks and naming behavior.
   * @returns Lazy completion, a dry-run no-op, or ArtifactWriteError when removal fails.
   */
  readonly cleanup: (config: Config) => Effect.Effect<void, ArtifactWriteError>

  /**
   * Replace output and write artifacts sequentially in manifest order.
   * @param config - Resolved generator options, including callbacks and naming behavior.
   * @param manifest - Ordered artifact paths and source contents planned by ArtifactService.
   * @returns Lazy completion, a dry-run no-op, or ArtifactWriteError at the first failed filesystem operation.
   */
  readonly write: (
    config: Config,
    manifest: GeneratedArtifactManifest,
  ) => Effect.Effect<void, ArtifactWriteError>
}
