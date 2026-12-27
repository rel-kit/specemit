import type * as Effect from 'effect/Effect'

import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { Config } from '@specemit/sdk-generator-shared/types/config'

import type { GeneratorError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'

/**
 * Generation operations supplied by live or substituted parser, renderer and output capabilities.
 */
export interface GeneratorServiceShape {
  /**
   * Generate each resolved configuration under one shared concurrency policy.
   * @param configs - Configurations in caller order; returned client order matches this sequence.
   * @returns Lazy client results in input order or a GeneratorError; unfinished siblings are interrupted on failure.
   */
  readonly generateMany: (
    configs: readonly Config[],
  ) => Effect.Effect<readonly Client[], GeneratorError>

  /**
   * Parse, validate, render and optionally write one SDK configuration.
   * @param config - Resolved generator options, including callbacks and naming behavior.
   * @returns A lazy client with models, issues and artifacts, or the failed stage's GeneratorError.
   */
  readonly generateOne: (
    config: Config,
  ) => Effect.Effect<Client, GeneratorError>
}
