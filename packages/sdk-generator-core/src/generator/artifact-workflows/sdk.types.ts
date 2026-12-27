import type { ContractOperation } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/**
 * Mcp sdk operation contract used by SDK generation.
 */
export interface McpSdkOperation {
  /**
   * Operation retained by the SDK generation contract.
   */
  readonly operation: ContractOperation

  /**
   * Name retained by the SDK generation contract.
   */
  readonly name: string
}

/**
 * Mcp sdk domain contract used by SDK generation.
 */
export interface McpSdkDomain {
  /**
   * Domain retained by the SDK generation contract.
   */
  readonly domain: string

  /**
   * Identifier retained by the SDK generation contract.
   */
  readonly identifier: string

  /**
   * Resource class retained by the SDK generation contract.
   */
  readonly resourceClass: string

  /**
   * Resource file retained by the SDK generation contract.
   */
  readonly resourceFile: string

  /**
   * Schema registry retained by the SDK generation contract.
   */
  readonly schemaRegistry: string

  /**
   * Operations retained by the SDK generation contract.
   */
  readonly operations: readonly McpSdkOperation[]
}
