/**
 * Types of `mcp.report.ts`: the part of the generator result the report reads
 * and the report the `mcp` target puts on its plan.
 */
import type { SkippedOperation } from '@specemit/sdk-generator-mcp/generator/artifact-workflows/mcp-tool-mapping'
import type { ArtifactDiagnostic } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { SpecDiagnostic } from '../errors.types'

/** What `mcpReport` reads from one MCP generation. */
export type McpReportInput = {
  /** Number of tools generated. */
  readonly tools: number
  /** Operations left out, in contract order. */
  readonly skipped: ReadonlyArray<SkippedOperation>
  /** Every diagnostic of the generation. */
  readonly diagnostics: ReadonlyArray<ArtifactDiagnostic>
}

/** What the `mcp` target reports beside its files. */
export type McpReport = {
  /** Number of operations left out. */
  readonly skipped: number
  /** One warning per skipped operation, then the parameter adaptations. */
  readonly diagnostics: ReadonlyArray<SpecDiagnostic>
  /** Warning texts for people; each may span several lines. */
  readonly notices: ReadonlyArray<string>
}
