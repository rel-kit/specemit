import type { Dictionary } from '../../common/interfaces/Dictionary'
import type { WithEnumExtension } from '../../common/interfaces/WithEnumExtension'
import type { OpenApiDiscriminator } from './OpenApiDiscriminator'
import type { OpenApiExternalDocs } from './OpenApiExternalDocs'
import type { OpenApiReference } from './OpenApiReference'
import type { OpenApiXml } from './OpenApiXml'

/**
 * {@link} https://github.com/OAI/OpenAPI-Specification/blob/master/versions/3.1.0.md#schema-object
 */
export interface OpenApiSchema extends OpenApiReference, WithEnumExtension {
  /**
   * Additional properties retained by the portable generator contract.
   */
  additionalProperties?: boolean | OpenApiSchema

  /**
   * All of retained by the portable generator contract.
   */
  allOf?: OpenApiSchema[]

  /**
   * Any of retained by the portable generator contract.
   */
  anyOf?: OpenApiSchema[]

  /**
   * Const retained by the portable generator contract.
   */
  const?: string | number | boolean | null

  /**
   * Default retained by the portable generator contract.
   */
  default?: unknown

  /**
   * Deprecated retained by the portable generator contract.
   */
  deprecated?: boolean

  /**
   * Description retained by the portable generator contract.
   */
  description?: string

  /**
   * Discriminator retained by the portable generator contract.
   */
  discriminator?: OpenApiDiscriminator

  /**
   * Enum retained by the portable generator contract.
   */
  enum?: (string | number)[]

  /**
   * Example retained by the portable generator contract.
   */
  example?: unknown

  /**
   * Exclusive maximum retained by the portable generator contract.
   */
  exclusiveMaximum?: boolean

  /**
   * Exclusive minimum retained by the portable generator contract.
   */
  exclusiveMinimum?: boolean

  /**
   * External docs retained by the portable generator contract.
   */
  externalDocs?: OpenApiExternalDocs

  /**
   * Format retained by the portable generator contract.
   */
  format?:
    | 'binary'
    | 'boolean'
    | 'byte'
    | 'date-time'
    | 'date'
    | 'double'
    | 'float'
    | 'int32'
    | 'int64'
    | 'password'
    | 'string'

  /**
   * Items retained by the portable generator contract.
   */
  items?: OpenApiSchema

  /**
   * Maximum retained by the portable generator contract.
   */
  maximum?: number

  /**
   * Max items retained by the portable generator contract.
   */
  maxItems?: number

  /**
   * Max length retained by the portable generator contract.
   */
  maxLength?: number

  /**
   * Max properties retained by the portable generator contract.
   */
  maxProperties?: number

  /**
   * Minimum retained by the portable generator contract.
   */
  minimum?: number

  /**
   * Min items retained by the portable generator contract.
   */
  minItems?: number

  /**
   * Min length retained by the portable generator contract.
   */
  minLength?: number

  /**
   * Min properties retained by the portable generator contract.
   */
  minProperties?: number

  /**
   * Multiple of retained by the portable generator contract.
   */
  multipleOf?: number

  /**
   * Not retained by the portable generator contract.
   */
  not?: OpenApiSchema[]

  /**
   * Nullable retained by the portable generator contract.
   */
  nullable?: boolean

  /**
   * One of retained by the portable generator contract.
   */
  oneOf?: OpenApiSchema[]

  /**
   * Pattern retained by the portable generator contract.
   */
  pattern?: string

  /**
   * Prefix items retained by the portable generator contract.
   */
  prefixItems?: OpenApiSchema[]

  /**
   * Properties retained by the portable generator contract.
   */
  properties?: Dictionary<OpenApiSchema>

  /**
   * Read only retained by the portable generator contract.
   */
  readOnly?: boolean

  /**
   * Required retained by the portable generator contract.
   */
  required?: string[]

  /**
   * Title retained by the portable generator contract.
   */
  title?: string

  /**
   * Type retained by the portable generator contract.
   */
  type?: string | string[]

  /**
   * Unique items retained by the portable generator contract.
   */
  uniqueItems?: boolean

  /**
   * Write only retained by the portable generator contract.
   */
  writeOnly?: boolean

  /**
   * Xml retained by the portable generator contract.
   */
  xml?: OpenApiXml
}
