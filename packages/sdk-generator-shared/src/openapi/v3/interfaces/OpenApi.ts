import type { OpenApiComponents } from './OpenApiComponents'
import type { OpenApiExternalDocs } from './OpenApiExternalDocs'
import type { OpenApiInfo } from './OpenApiInfo'
import type { OpenApiPaths } from './OpenApiPaths'
import type { OpenApiSecurityRequirement } from './OpenApiSecurityRequirement'
import type { OpenApiServer } from './OpenApiServer'
import type { OpenApiTag } from './OpenApiTag'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md
 */
export interface OpenApi {
  /**
   * Components retained by the portable generator contract.
   */
  components?: OpenApiComponents

  /**
   * External docs retained by the portable generator contract.
   */
  externalDocs?: OpenApiExternalDocs

  /**
   * Info retained by the portable generator contract.
   */
  info: OpenApiInfo

  /**
   * Openapi retained by the portable generator contract.
   */
  openapi: string

  /**
   * Paths retained by the portable generator contract.
   */
  paths: OpenApiPaths

  /**
   * Security retained by the portable generator contract.
   */
  security?: OpenApiSecurityRequirement[]

  /**
   * Servers retained by the portable generator contract.
   */
  servers?: OpenApiServer[]

  /**
   * Tags retained by the portable generator contract.
   */
  tags?: OpenApiTag[]
}
