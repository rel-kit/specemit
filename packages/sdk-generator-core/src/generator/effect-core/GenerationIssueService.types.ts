import type * as Effect from 'effect/Effect'

import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { Config } from '@specemit/sdk-generator-shared/types/config'

import type { GenerationIssueFailure } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'

/**
 * Blocking-diagnostic gate between parsing and output planning.
 */
export interface GenerationIssueServiceShape {
  /**
   * Stop generation when the client has a blocking diagnostic.
   * @param client - Parsed generator client whose model and operation identities are preserved.
   * @param config - Resolved configuration retained in the public service contract; the live gate does not read it.
   * @returns Lazy completion for nonblocking issues or GenerationIssueFailure retaining the existing complete issue list.
   */
  readonly failOnBlockingIssues: (
    client: Client,
    config: Config,
  ) => Effect.Effect<void, GenerationIssueFailure>
}
