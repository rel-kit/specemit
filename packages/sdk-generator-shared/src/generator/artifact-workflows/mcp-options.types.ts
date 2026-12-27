/**
 * Auth mapping contract used by MCP generation and execution.
 */
export type AuthMapping = {
  /**
   * Scheme retained by the MCP generation and execution contract.
   */
  scheme: string

  /**
   * Type retained by the MCP generation and execution contract.
   */
  type: 'apiKey' | 'bearer' | 'basic'

  /**
   * Location retained by the MCP generation and execution contract.
   */
  location?: 'header' | 'query'

  /**
   * Name retained by the MCP generation and execution contract.
   */
  name?: string

  /**
   * Environment retained by the MCP generation and execution contract.
   */
  environment: string[]
}
