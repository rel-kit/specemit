import type * as Effect from 'effect/Effect'

import type { OpenApi } from '../../openapi/index'
import type { Config } from '@specemit/sdk-generator-shared/types/config'
import type { OpenApiInputError } from '@specemit/sdk-generator-shared/generator/effect-core/GeneratorErrors'

/**
 * OpenAPI v2/v3 document passed to the parser after source loading or inline-object selection.
 */
export type ResolvedOpenApiInput = OpenApi

/**
 * Source loading and reference-bundling capability with a bounded input deadline.
 */
export interface OpenApiInputServiceShape {
  /**
   * Resolve a local/remote JSON or YAML source, or retain an inline document.
   * @param input - Source location or inline OpenAPI object.
   * @returns A lazy document or OpenApiInputError for loading failures/deadlines; semantic parsing belongs to ClientParserService.
   */
  readonly resolve: (
    input: Config['input'],
  ) => Effect.Effect<ResolvedOpenApiInput, OpenApiInputError>
}
