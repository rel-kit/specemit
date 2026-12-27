import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { OpenApiServerVariable } from './OpenApiServerVariable'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#server-object
 */
export interface OpenApiServer {
  /**
   * Url retained by the portable generator contract.
   */
  url: string

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * Variables retained by the portable generator contract.
   */
  variables?: Dictionary<OpenApiServerVariable>
}
