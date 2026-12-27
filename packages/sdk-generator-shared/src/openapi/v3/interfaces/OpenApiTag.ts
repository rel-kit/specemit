import type { OpenApiExternalDocs } from './OpenApiExternalDocs'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#tag-object
 */
export interface OpenApiTag {
  /**
   * Name retained by the portable generator contract.
   */
  name: string

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * External docs retained by the portable generator contract.
   */
  externalDocs?: OpenApiExternalDocs
}
