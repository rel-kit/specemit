import type { OpenApiOAuthFlow } from './OpenApiOAuthFlow'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#oauth-flows-object
 */
export interface OpenApiOAuthFlows {
  /**
   * Implicit retained by the portable generator contract.
   */
  implicit?: OpenApiOAuthFlow

  /**
   * Password retained by the portable generator contract.
   */
  password?: OpenApiOAuthFlow

  /**
   * Client credentials retained by the portable generator contract.
   */
  clientCredentials?: OpenApiOAuthFlow

  /**
   * Authorization code retained by the portable generator contract.
   */
  authorizationCode?: OpenApiOAuthFlow
}
