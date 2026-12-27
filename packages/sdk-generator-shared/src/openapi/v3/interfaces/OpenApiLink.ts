import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { OpenApiReference } from './OpenApiReference'
import type { OpenApiServer } from './OpenApiServer'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#link-object
 */
export interface OpenApiLink extends OpenApiReference {
  /**
   * Operation ref retained by the portable generator contract.
   */
  operationRef?: string

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  operationId?: string

  /**
   * Parameters retained by the portable generator contract.
   */
  parameters?: Dictionary<unknown>

  /**
   * Request body retained by the portable generator contract.
   */
  requestBody?: unknown

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * Server retained by the portable generator contract.
   */
  server?: OpenApiServer
}
