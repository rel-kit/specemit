import type path from 'node:path'

/**
 * Dictionary contract used by sdk documentation.
 * @typeParam T - Value or model type carried through the input and result.
 */
export type Dictionary<T> = Record<string, T>

/**
 * Raw media type contract used by sdk documentation.
 */
export interface RawMediaType {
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
 * Raw parameter contract used by sdk documentation.
 */
export interface RawParameter {
  /**
   * $ref retained by the sdk documentation contract.
   */
  $ref?: string | undefined

  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined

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
   * In retained by the sdk documentation contract.
   */
  in?: string | undefined

  /**
   * Name retained by the sdk documentation contract.
   */
  name?: string | undefined

  /**
   * Required retained by the sdk documentation contract.
   */
  required?: boolean | undefined

  /**
   * Executable validation contract for schema at the sdk documentation boundary.
   */
  schema?: unknown
}

/**
 * Raw request body contract used by sdk documentation.
 */
export interface RawRequestBody {
  /**
   * Content retained by the sdk documentation contract.
   */
  content?: Dictionary<RawMediaType> | undefined

  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined

  /**
   * Required retained by the sdk documentation contract.
   */
  required?: boolean | undefined
}

/**
 * Raw response contract used by sdk documentation.
 */
export interface RawResponse {
  /**
   * $ref retained by the sdk documentation contract.
   */
  $ref?: string | undefined

  /**
   * Content retained by the sdk documentation contract.
   */
  content?: Dictionary<RawMediaType> | undefined

  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined
}

/**
 * Raw operation contract used by sdk documentation.
 */
export interface RawOperation {
  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  operationId?: string | undefined

  /**
   * Parameters retained by the sdk documentation contract.
   */
  parameters?: RawParameter[] | undefined

  /**
   * Request body retained by the sdk documentation contract.
   */
  requestBody?: RawRequestBody | undefined

  /**
   * Responses retained by the sdk documentation contract.
   */
  responses?: Dictionary<RawResponse> | undefined

  /**
   * Security retained by the sdk documentation contract.
   */
  security?: Record<string, unknown>[] | undefined

  /**
   * Summary retained by the sdk documentation contract.
   */
  summary?: string | undefined

  /**
   * Tags retained by the sdk documentation contract.
   */
  tags?: string[] | undefined
}

/**
 * Raw operation entry contract used by sdk documentation.
 */
export interface RawOperationEntry {
  /**
   * Method retained by the sdk documentation contract.
   */
  method: string

  /**
   * Operation retained by the sdk documentation contract.
   */
  operation: RawOperation

  /**
   * Path retained by the sdk documentation contract.
   */
  path: string
}

/**
 * Raw path item contract used by sdk documentation.
 */
export interface RawPathItem extends Record<string, unknown> {
  /**
   * Parameters retained by the sdk documentation contract.
   */
  parameters?: RawParameter[] | undefined
}

/**
 * Reference tree node contract used by sdk documentation.
 */
export type ReferenceTreeNode = {
  /**
   * Children retained by the sdk documentation contract.
   */
  children: Map<string, ReferenceTreeNode>

  /**
   * Name retained by the sdk documentation contract.
   */
  name: string

  /**
   * Type retained by the sdk documentation contract.
   */
  type: 'file' | 'folder'
}
