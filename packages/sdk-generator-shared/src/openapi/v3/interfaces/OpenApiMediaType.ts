import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { OpenApiEncoding } from './OpenApiEncoding'
import type { OpenApiExample } from './OpenApiExample'
import type { OpenApiReference } from './OpenApiReference'
import type { OpenApiSchema } from './OpenApiSchema'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#media-type-object
 */
export interface OpenApiMediaType extends OpenApiReference {
  /**
   * Executable validation contract for schema at the portable generator contracts boundary.
   */
  schema?: OpenApiSchema

  /**
   * Example retained by the portable generator contract.
   */
  example?: unknown

  /**
   * Examples retained by the portable generator contract.
   */
  examples?: Dictionary<OpenApiExample>

  /**
   * Encoding retained by the portable generator contract.
   */
  encoding?: Dictionary<OpenApiEncoding>
}
