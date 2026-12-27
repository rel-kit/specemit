import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { OpenApiExternalDocs } from './OpenApiExternalDocs'
import type { OpenApiInfo } from './OpenApiInfo'
import type { OpenApiParameter } from './OpenApiParameter'
import type { OpenApiPath } from './OpenApiPath'
import type { OpenApiResponse } from './OpenApiResponse'
import type { OpenApiSchema } from './OpenApiSchema'
import type { OpenApiSecurityRequirement } from './OpenApiSecurityRequirement'
import type { OpenApiSecurityScheme } from './OpenApiSecurityScheme'
import type { OpenApiTag } from './OpenApiTag'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/2.0.md
 */
export interface OpenApi {
  /**
   * Base path retained by the portable generator contract.
   */
  basePath?: string

  /**
   * Consumes retained by the portable generator contract.
   */
  consumes?: string[]

  /**
   * Definitions retained by the portable generator contract.
   */
  definitions?: Dictionary<OpenApiSchema>

  /**
   * External docs retained by the portable generator contract.
   */
  externalDocs?: OpenApiExternalDocs

  /**
   * Host retained by the portable generator contract.
   */
  host?: string

  /**
   * Info retained by the portable generator contract.
   */
  info: OpenApiInfo

  /**
   * Parameters retained by the portable generator contract.
   */
  parameters?: Dictionary<OpenApiParameter>

  /**
   * Paths retained by the portable generator contract.
   */
  paths: Dictionary<OpenApiPath>

  /**
   * Produces retained by the portable generator contract.
   */
  produces?: string[]

  /**
   * Responses retained by the portable generator contract.
   */
  responses?: Dictionary<OpenApiResponse>

  /**
   * Schemes retained by the portable generator contract.
   */
  schemes?: string[]

  /**
   * Security retained by the portable generator contract.
   */
  security?: OpenApiSecurityRequirement[]

  /**
   * Security definitions retained by the portable generator contract.
   */
  securityDefinitions?: Dictionary<OpenApiSecurityScheme>

  /**
   * Swagger retained by the portable generator contract.
   */
  swagger: string

  /**
   * Tags retained by the portable generator contract.
   */
  tags?: OpenApiTag[]
}
