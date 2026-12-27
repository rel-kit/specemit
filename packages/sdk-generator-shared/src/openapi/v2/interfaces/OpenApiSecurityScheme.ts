import type { Dictionary } from '../../common/interfaces/Dictionary'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/2.0.md#security-scheme-object
 */
export interface OpenApiSecurityScheme {
  /**
   * Type retained by the portable generator contract.
   */
  type: 'basic' | 'apiKey' | 'oauth2'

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
  in?: 'query' | 'header'

  /**
   * Flow retained by the portable generator contract.
   */
  flow?: 'implicit' | 'password' | 'application' | 'accessCode'

  /**
   * Authorization url retained by the portable generator contract.
   */
  authorizationUrl?: string

  /**
   * Token url retained by the portable generator contract.
   */
  tokenUrl?: string

  /**
   * Scopes retained by the portable generator contract.
   */
  scopes: Dictionary<string>
}
