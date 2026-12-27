import type { executeMcpOperationEffect } from './mcp-runtime'

/**
 * Caller-selected credentials and transport for generated MCP operation execution.
 */
export type McpRuntimeOptions = {
  /**
   * Environment overrides for server variables and authentication; otherwise process.env is used.
   */
  env?: Record<string, string | undefined>

  /**
   * Substitute the network transport for tests or a caller-controlled fetch implementation.
   * @param input - Prepared API request URL.
   * @param init - Serialized method, headers, body and combined cancellation signal.
   * @returns The upstream response; rejections are translated into McpOperationError by the owning operation.
   */
  fetch?: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
}

/**
 * Tool arguments grouped by OpenAPI parameter location and optional request body.
 */
export type ParameterValues = Record<string, unknown>

/** HTTP execution port shared by live network and deterministic fetch Layers. */
export interface McpRuntimeServiceShape {
  /** Execute one operation with a deadline and scoped response-reader cleanup. */
  readonly execute: typeof executeMcpOperationEffect
}
