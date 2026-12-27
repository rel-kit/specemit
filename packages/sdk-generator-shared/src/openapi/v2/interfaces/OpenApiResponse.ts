import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { OpenApiExample } from './OpenApiExample'
import type { OpenApiHeader } from './OpenApiHeader'
import type { OpenApiReference } from './OpenApiReference'
import type { OpenApiSchema } from './OpenApiSchema'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/2.0.md#response-object
 */
export interface OpenApiResponse extends OpenApiReference {
  /**
   * Description retained by the portable generator contract.
   */
  description: string

  /**
   * Executable validation contract for schema at the portable generator contracts boundary.
   */
  schema?: OpenApiSchema & OpenApiReference

  /**
   * Headers retained by the portable generator contract.
   */
  headers?: Dictionary<OpenApiHeader>

  /**
   * Examples retained by the portable generator contract.
   */
  examples?: OpenApiExample
}
