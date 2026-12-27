import type { OpenApiOAuthFlows } from './OpenApiOAuthFlows'
import type { OpenApiReference } from './OpenApiReference'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#security-scheme-object
 */
export interface OpenApiSecurityScheme extends OpenApiReference {
  /**
   * Type retained by the portable generator contract.
   */
  type: 'apiKey' | 'http' | 'oauth2' | 'openIdConnect'

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * Name retained by the portable generator contract.
   */
  name?: string

  /**
   * In retained by the portable generator contract.
   */
  in?: 'query' | 'header' | 'cookie'

  /**
   * Scheme retained by the portable generator contract.
   */
  scheme?: string

  /**
   * Bearer format retained by the portable generator contract.
   */
  bearerFormat?: string

  /**
   * Flows retained by the portable generator contract.
   */
  flows?: OpenApiOAuthFlows

  /**
   * Open id connect url retained by the portable generator contract.
   */
  openIdConnectUrl?: string
}
