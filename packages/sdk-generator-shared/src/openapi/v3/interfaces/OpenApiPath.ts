import type { OpenApiOperation } from './OpenApiOperation'
import type { OpenApiParameter } from './OpenApiParameter'
import type { OpenApiServer } from './OpenApiServer'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#path-item-object
 */
export interface OpenApiPath {
  /**
   * Connect retained by the portable generator contract.
   */
  connect?: OpenApiOperation

  /**
   * Delete retained by the portable generator contract.
   */
  delete?: OpenApiOperation

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * Get retained by the portable generator contract.
   */
  get?: OpenApiOperation

  /**
   * Head retained by the portable generator contract.
   */
  head?: OpenApiOperation

  /**
   * Options retained by the portable generator contract.
   */
  options?: OpenApiOperation

  /**
   * Parameters retained by the portable generator contract.
   */
  parameters?: OpenApiParameter[]

  /**
   * Patch retained by the portable generator contract.
   */
  patch?: OpenApiOperation

  /**
   * Post retained by the portable generator contract.
   */
  post?: OpenApiOperation

  /**
   * Put retained by the portable generator contract.
   */
  put?: OpenApiOperation

  /**
   * Servers retained by the portable generator contract.
   */
  servers?: OpenApiServer[]

  /**
   * Summary retained by the portable generator contract.
   */
  summary?: string

  /**
   * Trace retained by the portable generator contract.
   */
  trace?: OpenApiOperation
}
