import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'

/**
 * Content contract used by openapi parsing.
 */
export interface Content {
  /**
   * HTTP content type associated with the downloadable generated artifact.
   */
  mediaType: string

  /**
   * Executable validation contract for schema at the openapi parsing boundary.
   */
  schema: OpenApiSchema
}
