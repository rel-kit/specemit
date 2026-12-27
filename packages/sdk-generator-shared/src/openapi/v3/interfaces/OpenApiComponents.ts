import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { OpenApiCallback } from './OpenApiCallback'
import type { OpenApiExample } from './OpenApiExample'
import type { OpenApiHeader } from './OpenApiHeader'
import type { OpenApiLink } from './OpenApiLink'
import type { OpenApiParameter } from './OpenApiParameter'
import type { OpenApiRequestBody } from './OpenApiRequestBody'
import type { OpenApiResponses } from './OpenApiResponses'
import type { OpenApiSchema } from './OpenApiSchema'
import type { OpenApiSecurityScheme } from './OpenApiSecurityScheme'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#components-object
 */
export interface OpenApiComponents {
  /**
   * Schemas retained by the portable generator contract.
   */
  schemas?: Dictionary<OpenApiSchema>

  /**
   * Responses retained by the portable generator contract.
   */
  responses?: Dictionary<OpenApiResponses>

  /**
   * Parameters retained by the portable generator contract.
   */
  parameters?: Dictionary<OpenApiParameter>

  /**
   * Examples retained by the portable generator contract.
   */
  examples?: Dictionary<OpenApiExample>

  /**
   * Request bodies retained by the portable generator contract.
   */
  requestBodies?: Dictionary<OpenApiRequestBody>

  /**
   * Headers retained by the portable generator contract.
   */
  headers?: Dictionary<OpenApiHeader>

  /**
   * Security schemes retained by the portable generator contract.
   */
  securitySchemes?: Dictionary<OpenApiSecurityScheme>

  /**
   * Links retained by the portable generator contract.
   */
  links?: Dictionary<OpenApiLink>

  /**
   * Callbacks retained by the portable generator contract.
   */
  callbacks?: Dictionary<OpenApiCallback>
}
