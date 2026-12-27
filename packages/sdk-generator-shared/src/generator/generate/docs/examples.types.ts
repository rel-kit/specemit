/**
 * Dictionary contract used by sdk documentation.
 * @typeParam T - Value or model type carried through the input and result.
 */
export type Dictionary<T> = Record<string, T>

/**
 * Docs example source contract used by sdk documentation.
 */
export type DocsExampleSource = 'explicit' | 'schema'

/**
 * Docs example contract used by sdk documentation.
 */
export interface DocsExample {
  /**
   * Name retained by the sdk documentation contract.
   */
  name?: string | undefined

  /**
   * Source retained by the sdk documentation contract.
   */
  source: DocsExampleSource

  /**
   * Summary retained by the sdk documentation contract.
   */
  summary?: string | undefined

  /**
   * Value retained by the sdk documentation contract.
   */
  value: unknown
}

/**
 * Docs media example contract used by sdk documentation.
 */
export interface DocsMediaExample extends DocsExample {
  /**
   * HTTP content type associated with the downloadable generated artifact.
   */
  mediaType: string
}

/**
 * Raw example source contract used by sdk documentation.
 */
export interface RawExampleSource {
  /**
   * Example retained by the sdk documentation contract.
   */
  example?: unknown

  /**
   * Examples retained by the sdk documentation contract.
   */
  examples?: Dictionary<{
    /**
     * Summary retained by the sdk documentation contract.
     */
    summary?: string | undefined

    /**
     * Value retained by the sdk documentation contract.
     */
    value?: unknown
  }>

  /**
   * Executable validation contract for schema at the sdk documentation boundary.
   */
  schema?: unknown
}

/**
 * Docs example mode contract used by sdk documentation.
 */
export type DocsExampleMode = 'request' | 'response'
