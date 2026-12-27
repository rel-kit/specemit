import type { OpenApiOperation } from './OpenApiOperation'
import type { OpenApiParameter } from './OpenApiParameter'
import type { OpenApiReference } from './OpenApiReference'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/2.0.md#path-item-object
 */
export interface OpenApiPath extends OpenApiReference {
  /**
   * Get retained by the portable generator contract.
   */
  get?: OpenApiOperation

  /**
   * Put retained by the portable generator contract.
   */
  put?: OpenApiOperation

  /**
   * Post retained by the portable generator contract.
   */
  post?: OpenApiOperation

  /**
   * Delete retained by the portable generator contract.
   */
  delete?: OpenApiOperation

  /**
   * Options retained by the portable generator contract.
   */
  options?: OpenApiOperation

  /**
   * Head retained by the portable generator contract.
   */
  head?: OpenApiOperation

  /**
   * Patch retained by the portable generator contract.
   */
  patch?: OpenApiOperation

  /**
   * Parameters retained by the portable generator contract.
   */
  parameters?: OpenApiParameter[]
}
