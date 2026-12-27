/**
 * Dictionary contract used by SDK generation.
 * @typeParam T - Value or model type carried through the input and result.
 */
export type Dictionary<T> = Record<string, T>

/**
 * Raw security requirement contract used by SDK generation.
 */
export type RawSecurityRequirement = Record<string, unknown>

/**
 * Raw security scheme contract used by SDK generation.
 */
export interface RawSecurityScheme {
  /**
   * Bearer format retained by the SDK generation contract.
   */
  bearerFormat?: string | undefined

  /**
   * Description retained by the SDK generation contract.
   */
  description?: string | undefined

  /**
   * In retained by the SDK generation contract.
   */
  in?: string | undefined

  /**
   * Name retained by the SDK generation contract.
   */
  name?: string | undefined

  /**
   * Scheme retained by the SDK generation contract.
   */
  scheme?: string | undefined

  /**
   * Type retained by the SDK generation contract.
   */
  type?: string | undefined
}

/**
 * Raw operation contract used by SDK generation.
 */
export interface RawOperation {
  /**
   * Security retained by the SDK generation contract.
   */
  security?: RawSecurityRequirement[] | undefined
}

/**
 * Normalized security scheme contract used by SDK generation.
 */
export interface NormalizedSecurityScheme {
  /**
   * Bearer format retained by the SDK generation contract.
   */
  bearerFormat?: string | undefined

  /**
   * Description retained by the SDK generation contract.
   */
  description?: string | undefined

  /**
   * In retained by the SDK generation contract.
   */
  in?: string | undefined

  /**
   * Key retained by the SDK generation contract.
   */
  key?: string | undefined

  /**
   * Name retained by the SDK generation contract.
   */
  name: string

  /**
   * Scheme retained by the SDK generation contract.
   */
  scheme?: string | undefined

  /**
   * Type retained by the SDK generation contract.
   */
  type: string
}

/**
 * Normalized security requirement contract used by SDK generation.
 */
export interface NormalizedSecurityRequirement {
  /**
   * Schemes retained by the SDK generation contract.
   */
  schemes: NormalizedSecurityScheme[]
}
