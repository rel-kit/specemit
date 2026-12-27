import type {
  DocsExample,
  DocsMediaExample,
} from '@specemit/sdk-generator-shared/generator/generate/docs/examples'

/**
 * Docs endpoint detail contract used by sdk documentation.
 */
export interface DocsEndpointDetail {
  /**
   * Method retained by the sdk documentation contract.
   */
  method: string

  /**
   * Path retained by the sdk documentation contract.
   */
  path: string

  /**
   * Sdk method retained by the sdk documentation contract.
   */
  sdkMethod: string

  /**
   * Tag retained by the sdk documentation contract.
   */
  tag: string
}

/**
 * Docs parameter detail contract used by sdk documentation.
 */
export interface DocsParameterDetail {
  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined

  /**
   * Examples retained by the sdk documentation contract.
   */
  examples?: readonly DocsExample[] | undefined

  /**
   * In retained by the sdk documentation contract.
   */
  in: string

  /**
   * Name retained by the sdk documentation contract.
   */
  name: string

  /**
   * Required retained by the sdk documentation contract.
   */
  required: boolean
}

/**
 * Docs request body detail contract used by sdk documentation.
 */
export interface DocsRequestBodyDetail {
  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined

  /**
   * Examples retained by the sdk documentation contract.
   */
  examples: readonly DocsMediaExample[]

  /**
   * Media types retained by the sdk documentation contract.
   */
  mediaTypes: readonly string[]

  /**
   * Required retained by the sdk documentation contract.
   */
  required: boolean
}

/**
 * Docs response detail contract used by sdk documentation.
 */
export interface DocsResponseDetail {
  /**
   * Description retained by the sdk documentation contract.
   */
  description?: string | undefined

  /**
   * Examples retained by the sdk documentation contract.
   */
  examples: readonly DocsMediaExample[]

  /**
   * Media types retained by the sdk documentation contract.
   */
  mediaTypes: readonly string[]

  /**
   * Status retained by the sdk documentation contract.
   */
  status: string
}

/**
 * Docs readiness summary contract used by sdk documentation.
 */
export interface DocsReadinessSummary {
  /**
   * Auth scheme count retained by the sdk documentation contract.
   */
  authSchemeCount: number

  /**
   * Model count retained by the sdk documentation contract.
   */
  modelCount: number

  /**
   * Operation count retained by the sdk documentation contract.
   */
  operationCount: number

  /**
   * Resource group count retained by the sdk documentation contract.
   */
  resourceGroupCount: number

  /**
   * Server count retained by the sdk documentation contract.
   */
  serverCount: number
}

/**
 * Docs start here item contract used by sdk documentation.
 */
export interface DocsStartHereItem {
  /**
   * Description retained by the sdk documentation contract.
   */
  description: string

  /**
   * Path retained by the sdk documentation contract.
   */
  path: string

  /**
   * Title retained by the sdk documentation contract.
   */
  title: string
}

/**
 * Docs parameter groups contract used by sdk documentation.
 */
export interface DocsParameterGroups {
  /**
   * Optional retained by the sdk documentation contract.
   */
  optional: DocsParameterDetail[]

  /**
   * Required retained by the sdk documentation contract.
   */
  required: DocsParameterDetail[]
}

/**
 * Docs response groups contract used by sdk documentation.
 */
export interface DocsResponseGroups {
  /**
   * Empty retained by the sdk documentation contract.
   */
  empty: DocsResponseDetail[]

  /**
   * Errors retained by the sdk documentation contract.
   */
  errors: DocsResponseDetail[]

  /**
   * Success retained by the sdk documentation contract.
   */
  success: DocsResponseDetail[]
}
