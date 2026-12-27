import type { Dictionary } from '../../common/interfaces/Dictionary'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#oauth-flow-object
 */
export interface OpenApiOAuthFlow {
  /**
   * Authorization url retained by the portable generator contract.
   */
  authorizationUrl: string

  /**
   * Token url retained by the portable generator contract.
   */
  tokenUrl: string

  /**
   * Refresh url retained by the portable generator contract.
   */
  refreshUrl?: string

  /**
   * Scopes retained by the portable generator contract.
   */
  scopes: Dictionary<string>
}
