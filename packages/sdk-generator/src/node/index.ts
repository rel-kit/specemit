/** Compatibility exports delegate to their owning domain without adding execution or instrumentation. */
export {
  createClient,
  createClientFromCanonicalProgram,
  defineConfig,
} from '..'
export type { UserConfig } from '../types/config'
export {
  canonicalizeSpecification,
  SpecificationService,
} from '../generator/artifact-workflows/specification'
export { ArtifactWorkflowError } from '../generator/artifact-workflows/core'
export {
  exportPostman,
  serializeCanonicalOpenApi,
  PostmanService,
} from '../generator/artifact-workflows/postman'
export type {
  CanonicalOpenApi,
  SpecificationInput,
  ContractOperation,
  ArtifactDiagnostic,
  ArtifactManifest,
} from '../generator/artifact-workflows/types'
export { createCanonicalDocumentation } from '../generator/artifact-workflows/documentation'

export { generateMcp } from '../generator/artifact-workflows/mcp'
export { generateScalarReference } from '../generator/artifact-workflows/scalar'
export {
  createRuntimeMcpServer,
  executeMcpOperation,
  handleRuntimeMcpRequest,
  mcpRuntimeDefinitionSchema,
  mcpRuntimeEnvironmentNames,
  type McpRuntimeDefinition,
  type McpRuntimeOptions,
} from '../generator/artifact-workflows/mcp-runtime'
export {
  artifactProgram,
  artifactFromCanonicalProgram,
} from '../generator/artifact-workflows/program'
export { syncPostmanCollection } from '../generator/artifact-workflows/postman'
