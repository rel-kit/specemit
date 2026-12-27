import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { WithEnumExtension } from '../../common/interfaces/WithEnumExtension'
import type { WithNullableExtension } from './Extensions/WithNullableExtension'
import type { OpenApiExternalDocs } from './OpenApiExternalDocs'
import type { OpenApiReference } from './OpenApiReference'
import type { OpenApiXml } from './OpenApiXml'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/2.0.md#schema-object
 */
export interface OpenApiSchema
  extends OpenApiReference,
    WithEnumExtension,
    WithNullableExtension {
  /**
   * Title retained by the portable generator contract.
   */
  title?: string

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * Default retained by the portable generator contract.
   */
  default?: unknown

  /**
   * Multiple of retained by the portable generator contract.
   */
  multipleOf?: number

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
   * Max properties retained by the portable generator contract.
   */
  maxProperties?: number

  /**
   * Min properties retained by the portable generator contract.
   */
  minProperties?: number

  /**
   * Required retained by the portable generator contract.
   */
  required?: string[]

  /**
   * Enum retained by the portable generator contract.
   */
  enum?: (string | number)[]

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
  items?: OpenApiSchema

  /**
   * All of retained by the portable generator contract.
   */
  allOf?: OpenApiSchema[]

  /**
   * Properties retained by the portable generator contract.
   */
  properties?: Dictionary<OpenApiSchema>

  /**
   * Additional properties retained by the portable generator contract.
   */
  additionalProperties?: boolean | OpenApiSchema

  /**
   * Discriminator retained by the portable generator contract.
   */
  discriminator?: string

  /**
   * Read only retained by the portable generator contract.
   */
  readOnly?: boolean

  /**
   * Xml retained by the portable generator contract.
   */
  xml?: OpenApiXml

  /**
   * External docs retained by the portable generator contract.
   */
  externalDocs?: OpenApiExternalDocs

  /**
   * Example retained by the portable generator contract.
   */
  example?: unknown
}
