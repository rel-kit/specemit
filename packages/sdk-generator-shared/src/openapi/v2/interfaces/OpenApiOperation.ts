import type { OpenApiExternalDocs } from './OpenApiExternalDocs'
import type { OpenApiParameter } from './OpenApiParameter'
import type { OpenApiResponses } from './OpenApiResponses'
import type { OpenApiSecurityRequirement } from './OpenApiSecurityRequirement'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/2.0.md#operation-object
 */
export interface OpenApiOperation {
  /**
   * Tags retained by the portable generator contract.
   */
  tags?: string[]

  /**
   * Summary retained by the portable generator contract.
   */
  summary?: string

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * External docs retained by the portable generator contract.
   */
  externalDocs?: OpenApiExternalDocs

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  operationId?: string

  /**
   * Consumes retained by the portable generator contract.
   */
  consumes?: string[]

  /**
   * Produces retained by the portable generator contract.
   */
  produces?: string[]

  /**
   * Parameters retained by the portable generator contract.
   */
  parameters?: OpenApiParameter[]

  /**
   * Responses retained by the portable generator contract.
   */
  responses: OpenApiResponses

  /**
   * Schemes retained by the portable generator contract.
   */
  schemes?: ('http' | 'https' | 'ws' | 'wss')[]

  /**
   * Deprecated retained by the portable generator contract.
   */
  deprecated?: boolean

  /**
   * Security retained by the portable generator contract.
   */
  security?: OpenApiSecurityRequirement[]
}
