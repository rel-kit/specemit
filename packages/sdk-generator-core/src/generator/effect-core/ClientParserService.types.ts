import type * as Effect from 'effect/Effect'

import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { Config } from '@specemit/sdk-generator-shared/types/config'

import type { ParseError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'

import type { ResolvedOpenApiInput } from './OpenApiInputService'

/**
 * OpenAPI v2/v3 parsing and generator-model postprocessing capability.
 */
export interface ClientParserServiceShape {
  /**
   * Parse and postprocess one document while retaining generation-option diagnostics.
   * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
   * @param config - Resolved generator options, including callbacks and naming behavior.
   * @returns A lazy client model or ParseError for a parser exception.
   */
  readonly parseClient: (
    openApi: ResolvedOpenApiInput,
    config: Config,
  ) => Effect.Effect<Client, ParseError>
}
