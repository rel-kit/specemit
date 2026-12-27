import type { ModelComposition } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'

import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'

/**
 * Composition contract used by openapi parsing.
 */
export type Composition = {
  /**
   * Definitions retained by the openapi parsing contract.
   */
  definitions: OpenApiSchema[]

  /**
   * Type retained by the openapi parsing contract.
   */
  type: ModelComposition['export']
}
