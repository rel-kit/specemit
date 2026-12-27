/** Compatibility exports delegate to their owning domain without adding execution or instrumentation. */
export {
  createRuntimeMcpServer,
  executeMcpOperation,
  handleRuntimeMcpRequest,
  mcpRuntimeDefinitionSchema,
  mcpRuntimeEnvironmentNames,
  type McpRuntimeDefinition,
  type McpRuntimeOptions,
} from '../generator/artifact-workflows/mcp-runtime'
