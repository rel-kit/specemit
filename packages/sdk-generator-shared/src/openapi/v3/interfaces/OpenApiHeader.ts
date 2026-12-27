import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { OpenApiExample } from './OpenApiExample'
import type { OpenApiReference } from './OpenApiReference'
import type { OpenApiSchema } from './OpenApiSchema'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#header-object
 */
export interface OpenApiHeader extends OpenApiReference {
  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * Required retained by the portable generator contract.
   */
  required?: boolean

  /**
   * Deprecated retained by the portable generator contract.
   */
  deprecated?: boolean

  /**
   * Allow empty value retained by the portable generator contract.
   */
  allowEmptyValue?: boolean

  /**
   * Style retained by the portable generator contract.
   */
  style?: string

  /**
   * Explode retained by the portable generator contract.
   */
  explode?: boolean

  /**
   * Allow reserved retained by the portable generator contract.
   */
  allowReserved?: boolean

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
}
