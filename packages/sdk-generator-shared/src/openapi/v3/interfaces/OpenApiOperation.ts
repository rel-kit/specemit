import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { OpenApiCallback } from './OpenApiCallback'
import type { OpenApiExternalDocs } from './OpenApiExternalDocs'
import type { OpenApiParameter } from './OpenApiParameter'
import type { OpenApiRequestBody } from './OpenApiRequestBody'
import type { OpenApiResponses } from './OpenApiResponses'
import type { OpenApiSecurityRequirement } from './OpenApiSecurityRequirement'
import type { OpenApiServer } from './OpenApiServer'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#operation-object
 */
export interface OpenApiOperation {
  /**
   * Callbacks retained by the portable generator contract.
   */
  callbacks?: Dictionary<OpenApiCallback>

  /**
   * Deprecated retained by the portable generator contract.
   */
  deprecated?: boolean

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
   * Parameters retained by the portable generator contract.
   */
  parameters?: OpenApiParameter[]

  /**
   * Request body retained by the portable generator contract.
   */
  requestBody?: OpenApiRequestBody

  /**
   * Responses retained by the portable generator contract.
   */
  responses: OpenApiResponses

  /**
   * Security retained by the portable generator contract.
   */
  security?: OpenApiSecurityRequirement[]

  /**
   * Servers retained by the portable generator contract.
   */
  servers?: OpenApiServer[]

  /**
   * Summary retained by the portable generator contract.
   */
  summary?: string

  /**
   * Tags retained by the portable generator contract.
   */
  tags?: string[]
}
