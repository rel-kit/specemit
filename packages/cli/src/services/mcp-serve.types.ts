/**
 * Input of `serveMcp`: the definition to serve and where.
 */
import type { McpRuntimeDefinition } from '@specemit/sdk-generator-mcp'

/** What `mcp serve` hands to the server. */
export type ServeMcpInput = {
  /** Tools, schemas and operations to serve. */
  readonly definition: McpRuntimeDefinition
  /** Interface to bind. */
  readonly host: string
  /** Port to bind; `0` asks for a free one. */
  readonly port: number
  /** API base URL override, if given. */
  readonly baseUrl?: string | undefined
}
