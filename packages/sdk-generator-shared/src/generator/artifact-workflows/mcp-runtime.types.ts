import type { z } from 'zod'
import type {
  mcpRuntimeDefinitionSchema,
  mcpRuntimeOperationSchema,
} from './mcp-runtime.schemas'

/**
 * Mcp runtime definition contract used by MCP generation and execution.
 */
export type McpRuntimeDefinition = z.infer<typeof mcpRuntimeDefinitionSchema>

/**
 * Mcp runtime operation contract used by MCP generation and execution.
 */
export type McpRuntimeOperation = z.infer<typeof mcpRuntimeOperationSchema>
