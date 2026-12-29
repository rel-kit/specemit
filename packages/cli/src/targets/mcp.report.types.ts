/**
 * Types of `mcp.report.ts`: the part of the generator result the report reads
 * and the report the `mcp` target puts on its plan.
 */
import type { SkippedOperation } from '@specemit/sdk-generator-mcp/generator/artifact-workflows/mcp-tool-mapping'
import type { FormatReport } from '@specemit/sdk-generator-shared/formatting/code-formatter.types'
import type { ArtifactDiagnostic } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { SpecDiagnostic } from '../errors.types'

/** What `mcpReport` reads from one MCP generation. */
export type McpReportInput = {
  /** Number of tools generated. */
  readonly tools: number
  /** Operations left out, in contract order. */
  readonly skipped: ReadonlyArray<SkippedOperation>
  /** Number of deprecated operations the selection left out. */
  readonly deprecatedSkipped: number
  /** `METHOD /path` of each of them, in contract order. */
  readonly deprecatedOperations: ReadonlyArray<string>
  /** Every diagnostic of the generation. */
  readonly diagnostics: ReadonlyArray<ArtifactDiagnostic>
  /** What the formatter did to the project files. */
  readonly formatting: FormatReport
}

/** What the `mcp` target reports beside its files. */
export type McpReport = {
  /** Number of operations left out: those that cannot become tools plus the deprecated ones. */
  readonly skipped: number
  /** One warning per skipped operation, the deprecated count when there is one, then the parameter adaptations. */
  readonly diagnostics: ReadonlyArray<SpecDiagnostic>
  /** Warning texts for people; each may span several lines. */
  readonly notices: ReadonlyArray<string>
}
