/**
 * Types for `mcp-project-harness.ts`: the part of a generated MCP project the
 * specs call after importing its `src/server.ts` at run time.
 */
import type { McpServer } from '@modelcontextprotocol/server'

/** Values of the embedded SDK's `validateResponses` option. */
export type ServerValidationMode = 'throw' | 'warn' | 'off'

/** Config a spec passes to the generated `createServer`. */
export interface ServerConfig {
  /** Base URL of the upstream API; it is never contacted, because `fetch` is stubbed. */
  readonly baseUrl: string
  /** Stubbed transport answering every upstream request. */
  readonly fetch: () => Promise<Response>
  /** Validation mode of the embedded SDK; omitted to test what the server chooses. */
  readonly validateResponses?: ServerValidationMode
}

/** The generated `src/server.ts` module. */
export interface ServerModule {
  /** Builds an MCP server with one tool per operation over the embedded SDK. */
  readonly createServer: (config: ServerConfig) => McpServer
}

/** How one tool call ended, reduced to what the specs assert. */
export interface ToolOutcome {
  /** Whether the tool reported an error. */
  readonly isError: boolean
  /** Error code of the tool's error envelope; absent for a success. */
  readonly code: string | undefined
}
