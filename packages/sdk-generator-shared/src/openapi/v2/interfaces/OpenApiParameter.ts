import type { WithEnumExtension } from '../../common/interfaces/WithEnumExtension'
import type { WithNullableExtension } from './Extensions/WithNullableExtension'
import type { OpenApiItems } from './OpenApiItems'
import type { OpenApiReference } from './OpenApiReference'
import type { OpenApiSchema } from './OpenApiSchema'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/2.0.md#parameter-object
 */
export interface OpenApiParameter
  extends OpenApiReference,
    WithEnumExtension,
    WithNullableExtension {
  /**
   * Name retained by the portable generator contract.
   */
  name: string

  /**
   * In retained by the portable generator contract.
   */
  in: 'path' | 'query' | 'header' | 'formData' | 'body'

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * Required retained by the portable generator contract.
   */
  required?: boolean

  /**
   * Executable validation contract for schema at the portable generator contracts boundary.
   */
  schema?: OpenApiSchema

  /**
   * Type retained by the portable generator contract.
   */
  type?: string

  /**
   * Format retained by the portable generator contract.
   */
  format?:
    | 'int32'
    | 'int64'
    | 'float'
    | 'double'
    | 'string'
    | 'boolean'
    | 'byte'
    | 'binary'
    | 'date'
    | 'date-time'
    | 'password'

  /**
   * Allow empty value retained by the portable generator contract.
   */
  allowEmptyValue?: boolean

  /**
   * Items retained by the portable generator contract.
   */
  items?: OpenApiItems

  /**
   * Collection format retained by the portable generator contract.
   */
  collectionFormat?: 'csv' | 'ssv' | 'tsv' | 'pipes' | 'multi'

  /**
   * Default retained by the portable generator contract.
   */
  default?: unknown

  /**
   * Maximum retained by the portable generator contract.
   */
  maximum?: number

  /**
   * Exclusive maximum retained by the portable generator contract.
   */
  exclusiveMaximum?: boolean

  /**
   * Minimum retained by the portable generator contract.
   */
  minimum?: number

  /**
   * Exclusive minimum retained by the portable generator contract.
   */
  exclusiveMinimum?: boolean

  /**
   * Max length retained by the portable generator contract.
   */
  maxLength?: number

  /**
   * Min length retained by the portable generator contract.
   */
  minLength?: number

  /**
   * Pattern retained by the portable generator contract.
   */
  pattern?: string

  /**
   * Max items retained by the portable generator contract.
   */
  maxItems?: number

  /**
   * Min items retained by the portable generator contract.
   */
  minItems?: number

  /**
   * Unique items retained by the portable generator contract.
   */
  uniqueItems?: boolean

  /**
   * Enum retained by the portable generator contract.
   */
  enum?: (string | number)[]

  /**
   * Multiple of retained by the portable generator contract.
   */
  multipleOf?: number
}
