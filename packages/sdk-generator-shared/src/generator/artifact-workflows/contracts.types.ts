import type { z } from 'zod'

import type {
  mcpOptionsSchema,
  mcpPackageSchema,
  postmanOptionsSchema,
  postmanSyncOptionsSchema,
  artifactRequestSchema,
  workflowResultSchema,
  artifactResponseSchema,
  jobPhaseSchema,
  generationJobSchema,
  generationJobViewSchema,
} from './contracts.schemas'

/**
 * Mcp options contract used by portable generator contracts.
 */
export type McpOptions = z.input<typeof mcpOptionsSchema>

/** The MCP server as a package of a monorepo. */
export type McpPackageOptions = z.output<typeof mcpPackageSchema>

/**
 * Normalized mcp options contract used by portable generator contracts.
 */
export type NormalizedMcpOptions = z.output<typeof mcpOptionsSchema>

/**
 * Postman options contract used by portable generator contracts.
 */
export type PostmanOptions = z.input<typeof postmanOptionsSchema>

/**
 * Postman sync options contract used by portable generator contracts.
 */
export type PostmanSyncOptions = z.input<typeof postmanSyncOptionsSchema>

/**
 * Artifact request contract used by portable generator contracts.
 */
export type ArtifactRequest = z.input<typeof artifactRequestSchema>

/**
 * Normalized artifact request contract used by portable generator contracts.
 */
export type NormalizedArtifactRequest = z.output<typeof artifactRequestSchema>

/**
 * Artifact workflow result contract used by portable generator contracts.
 */
export type ArtifactWorkflowResult = z.infer<typeof workflowResultSchema>

/**
 * Artifact response contract used by portable generator contracts.
 */
export type ArtifactResponse = z.infer<typeof artifactResponseSchema>

/**
 * Job phase contract used by portable generator contracts.
 */
export type JobPhase = z.infer<typeof jobPhaseSchema>

/**
 * Generation job contract used by portable generator contracts.
 */
export type GenerationJob = z.infer<typeof generationJobSchema>

/**
 * Generation job view contract used by portable generator contracts.
 */
export type GenerationJobView = z.infer<typeof generationJobViewSchema>
