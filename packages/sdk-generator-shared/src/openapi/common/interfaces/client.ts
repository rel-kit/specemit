import type { SdkResourcePath } from '../../../generator/generate/sdkResourcePaths.types'
import type { OpenApiParameter } from '../../v3/interfaces/OpenApiParameter'

/**
 * Model composition contract used by portable generator contracts.
 */
export interface ModelComposition
  extends Pick<Model, '$refs' | 'enums' | 'imports' | 'properties'> {
  /**
   * Export retained by the portable generator contract.
   */
  export: Extract<Model['export'], 'all-of' | 'any-of' | 'one-of'>
}

/**
 * Enum contract used by portable generator contracts.
 */
export interface Enum {
  /**
   * Custom description retained by the portable generator contract.
   */
  customDescription?: string | undefined

  /**
   * Custom name retained by the portable generator contract.
   */
  customName?: string | undefined

  /**
   * Description retained by the portable generator contract.
   */
  description?: string | undefined

  /**
   * Value retained by the portable generator contract.
   */
  value: string | number
}

/**
 * Operation parameter contract used by portable generator contracts.
 */
export interface OperationParameter extends Model {
  /**
   * In retained by the portable generator contract.
   */
  in: 'body' | 'cookie' | 'formData' | 'header' | 'path' | 'query'

  /**
   * Prop retained by the portable generator contract.
   */
  prop: string

  /**
   * HTTP content type associated with the downloadable generated artifact.
   */
  mediaType: string | null
}

/**
 * Operation parameters contract used by portable generator contracts.
 */
export interface OperationParameters extends Pick<Model, '$refs' | 'imports'> {
  /**
   * Parameters retained by the portable generator contract.
   */
  parameters: OperationParameter[]

  /**
   * Parameters body retained by the portable generator contract.
   */
  parametersBody: OperationParameter | null

  /**
   * Parameters cookie retained by the portable generator contract.
   */
  parametersCookie: OperationParameter[]

  /**
   * Parameters form retained by the portable generator contract.
   */
  parametersForm: OperationParameter[]

  /**
   * Parameters header retained by the portable generator contract.
   */
  parametersHeader: OperationParameter[]

  /**
   * Parameters path retained by the portable generator contract.
   */
  parametersPath: OperationParameter[]

  /**
   * Parameters query retained by the portable generator contract.
   */
  parametersQuery: OperationParameter[]
}

/**
 * Operation response contract used by portable generator contracts.
 */
export interface OperationResponse extends Model {
  /**
   * In retained by the portable generator contract.
   */
  in: 'header' | 'response'

  /**
   * Code retained by the portable generator contract.
   */
  code: number | 'default' | '1XX' | '2XX' | '3XX' | '4XX' | '5XX'

  /**
   * HTTP content type associated with the downloadable generated artifact.
   */
  mediaType: string | null

  /**
   * Response types retained by the portable generator contract.
   */
  responseTypes: Array<'error' | 'success'>
}

/**
 * Method contract used by portable generator contracts.
 */
export type Method =
  | 'CONNECT'
  | 'DELETE'
  | 'GET'
  | 'HEAD'
  | 'OPTIONS'
  | 'PATCH'
  | 'POST'
  | 'PUT'
  | 'TRACE'

/**
 * Operation contract used by portable generator contracts.
 */
export interface Operation extends OperationParameters {
  /**
   * Deprecated retained by the portable generator contract.
   */
  deprecated: boolean

  /**
   * Description retained by the portable generator contract.
   */
  description: string | null

  /**
   * The operationId from OpenAPI specification.
   */
  id: string | null

  /**
   * Method retained by the portable generator contract.
   */
  method: Method

  /**
   * Name retained by the portable generator contract.
   */
  name: string

  /**
   * Path retained by the portable generator contract.
   */
  path: string

  /**
   * Response header retained by the portable generator contract.
   */
  responseHeader: string | null

  /**
   * All operation responses defined in OpenAPI specification.
   * Sorted by status code.
   */
  responses: OperationResponse[]

  /**
   * Service name, might be without postfix. This will be used to name the
   * exported class.
   */
  service: string

  /**
   * Property names that lead from the SDK entry object to this operation's
   * resource. The parser sets it for every operation after names are final
   * (`assignSdkResourcePaths`); it is absent on an operation built by hand.
   */
  sdkResourcePath?: SdkResourcePath | undefined

  /**
   * Group the operation belongs to when the SDK is generated with
   * `grouping: 'tag'`: its first tag as a camel-case identifier. The parser
   * sets it (`applyTagGrouping`); it is absent in `path` mode and on an
   * operation without a usable tag, which are placed by their path.
   */
  sdkGroupName?: string | undefined

  /**
   * The operation's first tag exactly as the document spells it. The parser
   * sets it (`recordOperationSource`); it is absent on an untagged operation
   * and on an operation built by hand. `service` is this tag turned into a
   * class name, which loses accents and non-Latin text.
   */
  ownerTag?: string | undefined

  /**
   * Zero-based position of the operation in the document: paths in order,
   * then methods in order. The parser sets it (`recordOperationSource`) so
   * that a pass over operations of several services can follow document
   * order; it is absent on an operation built by hand.
   */
  documentIndex?: number | undefined

  /**
   * Summary retained by the portable generator contract.
   */
  summary: string | null
}

/**
 * Schema contract used by portable generator contracts.
 */
export interface Schema {
  /**
   * Default retained by the portable generator contract.
   */
  default?: unknown

  /**
   * Exclusive maximum retained by the portable generator contract.
   */
  exclusiveMaximum?: boolean | undefined

  /**
   * Exclusive minimum retained by the portable generator contract.
   */
  exclusiveMinimum?: boolean | undefined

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
    | undefined

  /**
   * Is definition retained by the portable generator contract.
   */
  isDefinition: boolean

  /**
   * Is nullable retained by the portable generator contract.
   */
  isNullable: boolean

  /**
   * Is read only retained by the portable generator contract.
   */
  isReadOnly: boolean

  /**
   * Is required retained by the portable generator contract.
   */
  isRequired: boolean

  /**
   * Maximum retained by the portable generator contract.
   */
  maximum?: number | undefined

  /**
   * Max items retained by the portable generator contract.
   */
  maxItems?: number | undefined

  /**
   * Max length retained by the portable generator contract.
   */
  maxLength?: number | undefined

  /**
   * Max properties retained by the portable generator contract.
   */
  maxProperties?: number | undefined

  /**
   * Minimum retained by the portable generator contract.
   */
  minimum?: number | undefined

  /**
   * Min items retained by the portable generator contract.
   */
  minItems?: number | undefined

  /**
   * Min length retained by the portable generator contract.
   */
  minLength?: number | undefined

  /**
   * Min properties retained by the portable generator contract.
   */
  minProperties?: number | undefined

  /**
   * Multiple of retained by the portable generator contract.
   */
  multipleOf?: number | undefined

  /**
   * Pattern retained by the portable generator contract.
   */
  pattern?: string | undefined

  /**
   * Unique items retained by the portable generator contract.
   */
  uniqueItems?: boolean | undefined
}

/**
 * Model meta contract used by portable generator contracts.
 */
export interface ModelMeta {
  /**
   * Ref to the type in OpenAPI specification.
   */
  $ref: string

  /**
   * Name passed to the initial `getModel()` call.
   */
  name: string
}

/**
 * Model contract used by portable generator contracts.
 */
export interface Model extends Schema {
  /**
   * **Experimental.** Contains list of original refs so they can be used
   * to access the schema from anywhere instead of relying on string name.
   * This allows us to do things like detect type of ref.
   */
  $refs: string[]

  /**
   * How the source object schema treats keys it does not declare. `false`
   * forbids them, a model constrains their values, and `true` marks a declared
   * object that accepts any value under them (the JSON Schema default). Absent
   * when the schema was not parsed as an object, including synthetic models.
   */
  additionalProperties?: Model | boolean | undefined

  /**
   * Base retained by the portable generator contract.
   */
  base: string

  /**
   * Deprecated retained by the portable generator contract.
   */
  deprecated?: boolean | undefined

  /**
   * Description retained by the portable generator contract.
   */
  description: string | null

  /**
   * Enum retained by the portable generator contract.
   */
  enum: Enum[]

  /**
   * Enums retained by the portable generator contract.
   */
  enums: Model[]

  /**
   * Export retained by the portable generator contract.
   */
  export:
    | 'all-of'
    | 'any-of'
    | 'array'
    | 'const'
    | 'dictionary'
    | 'enum'
    | 'generic'
    | 'interface'
    | 'one-of'
    | 'reference'

  /**
   * Imports retained by the portable generator contract.
   */
  imports: string[]

  /**
   * In retained by the portable generator contract.
   */
  in:
    | OperationParameter['in']
    | OpenApiParameter['in']
    | OperationResponse['in']
    | ''

  /**
   * Link retained by the portable generator contract.
   */
  link: Model | Model[] | null

  /**
   * Meta retained by the portable generator contract.
   */
  meta?: ModelMeta | undefined

  /**
   * @deprecated use `meta.name` instead
   */
  name: string

  /**
   * Properties retained by the portable generator contract.
   */
  properties: Model[]

  /**
   * Template retained by the portable generator contract.
   */
  template: string | null

  /**
   * Type retained by the portable generator contract.
   */
  type: string
}

/**
 * Service contract used by portable generator contracts.
 */
export interface Service extends Pick<Model, '$refs' | 'imports' | 'name'> {
  /**
   * Operations retained by the portable generator contract.
   */
  operations: Operation[]
}
