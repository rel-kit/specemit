/**
 * Dictionary contract used by SDK generation.
 * @typeParam T - Value or model type carried through the input and result.
 */
export type Dictionary<T> = Record<string, T>

/**
 * Raw example contract used by SDK generation.
 */
export interface RawExample {
  /**
   * Summary retained by the SDK generation contract.
   */
  summary?: string | undefined

  /**
   * Value retained by the SDK generation contract.
   */
  value: unknown
}

/**
 * Raw example source contract used by SDK generation.
 */
export interface RawExampleSource {
  /**
   * Example retained by the SDK generation contract.
   */
  example?: unknown

  /**
   * Examples retained by the SDK generation contract.
   */
  examples?: Dictionary<{
    /**
     * Summary retained by the SDK generation contract.
     */
    summary?: string | undefined

    /**
     * Value retained by the SDK generation contract.
     */
    value?: unknown
  }>

  /**
   * Executable validation contract for schema at the SDK generation boundary.
   */
  schema?: unknown
}

/**
 * Raw media type contract used by SDK generation.
 */
export interface RawMediaType extends RawExampleSource {}

/**
 * Raw parameter contract used by SDK generation.
 */
export interface RawParameter extends RawExampleSource {
  /**
   * $ref retained by the SDK generation contract.
   */
  $ref?: string | undefined

  /**
   * In retained by the SDK generation contract.
   */
  in?: string | undefined

  /**
   * Name retained by the SDK generation contract.
   */
  name?: string | undefined

  /**
   * Required retained by the SDK generation contract.
   */
  required?: boolean | undefined

  /**
   * Executable validation contract for schema at the SDK generation boundary.
   */
  schema?: unknown
}

/**
 * Raw request body contract used by SDK generation.
 */
export interface RawRequestBody {
  /**
   * Content retained by the SDK generation contract.
   */
  content?: Dictionary<RawMediaType> | undefined
}

/**
 * Raw operation contract used by SDK generation.
 */
export interface RawOperation {
  /**
   * Parameters retained by the SDK generation contract.
   */
  parameters?: RawParameter[] | undefined

  /**
   * Request body retained by the SDK generation contract.
   */
  requestBody?: RawRequestBody | undefined
}

/**
 * Raw path item contract used by SDK generation.
 */
export interface RawPathItem extends Record<string, unknown> {
  /**
   * Parameters retained by the SDK generation contract.
   */
  parameters?: RawParameter[] | undefined
}
