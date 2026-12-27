import type { WithEnumExtension } from '../../common/interfaces/WithEnumExtension'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/2.0.md#items-object)
 */
export interface OpenApiItems extends WithEnumExtension {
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
   * Items retained by the portable generator contract.
   */
  items?: OpenApiItems

  /**
   * Collection format retained by the portable generator contract.
   */
  collectionFormat?: 'csv' | 'ssv' | 'tsv' | 'pipes'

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
  exclusiveMaximum?: number

  /**
   * Minimum retained by the portable generator contract.
   */
  minimum?: number

  /**
   * Exclusive minimum retained by the portable generator contract.
   */
  exclusiveMinimum?: number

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
