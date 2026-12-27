import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { OpenApiExample } from './OpenApiExample'
import type { OpenApiReference } from './OpenApiReference'
import type { OpenApiSchema } from './OpenApiSchema'

/**
 * Add only one type for now as that is enough for current parser support.
 * More media types can be added when fixtures require them.
 */
type MediaType = 'application/json'

/**
 * Encoding support can be added when a fixture requires it.
 */
interface MediaTypeObject {
  /**
   * Example retained by the portable generator contract.
   */
  example?: unknown

  /**
   * Examples retained by the portable generator contract.
   */
  examples?: Dictionary<OpenApiExample>

  /**
   * Executable validation contract for schema at the portable generator contracts boundary.
   */
  schema: OpenApiSchema
  // encoding?
}

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#parameter-object
 */
export interface OpenApiParameter extends OpenApiReference {
  /**
   * Allow empty value retained by the portable generator contract.
   */
  allowEmptyValue?: boolean

  /**
   * Allow reserved retained by the portable generator contract.
   */
  allowReserved?: boolean

  /**
   * Content retained by the portable generator contract.
   */
  content?: Record<MediaType, MediaTypeObject>

  /**
   * Deprecated retained by the portable generator contract.
   */
  deprecated?: boolean

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * Example retained by the portable generator contract.
   */
  example?: unknown

  /**
   * Examples retained by the portable generator contract.
   */
  examples?: Dictionary<OpenApiExample>

  /**
   * Explode retained by the portable generator contract.
   */
  explode?: boolean

  /**
   * In retained by the portable generator contract.
   */
  in: 'cookie' | 'formData' | 'header' | 'path' | 'query'

  /**
   * Name retained by the portable generator contract.
   */
  name: string

  /**
   * Nullable retained by the portable generator contract.
   */
  nullable?: boolean

  /**
   * Required retained by the portable generator contract.
   */
  required?: boolean

  /**
   * Executable validation contract for schema at the portable generator contracts boundary.
   */
  schema?: OpenApiSchema

  /**
   * Style retained by the portable generator contract.
   */
  style?: string
}
