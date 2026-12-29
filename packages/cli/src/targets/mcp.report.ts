/**
 * What the `mcp` target tells the user beyond the generated files, as pure
 * functions for `mcp.target.ts`. `mcpReport` turns the generator's skipped
 * operations and parameter adaptations into the plan's diagnostics (for
 * `--json`) and into notices (warning lines for people): how many operations
 * could not become tools and the first few (plus the formatter's notes
 * about files it left alone), with the flag that makes them
 * fail instead, how many deprecated operations the selection left out, with
 * `--include-deprecated`, and how many parameters were left out or synthesized. `explainSelection` appends the flags that narrow a selection
 * to the two selection-size failures, because the generator's own text cannot
 * name CLI flags.
 */
import {
  deprecatedSkipMessage,
  deprecatedSkippedCode,
} from '@specemit/sdk-generator-mcp/generator/artifact-workflows/mcp-deprecated-skips'
import type { ArtifactDiagnostic } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { tagGroupingSummaryCode } from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping.constants'
import { TargetFailed } from '../errors'
import { formattingDiagnostics } from './format-files'
import type { SpecDiagnostic } from '../errors.types'
import type { McpReport, McpReportInput } from './mcp.report.types'

/** Skipped operations listed in a notice before the remainder is counted. */
const listedSkips = 5

/** Flags that narrow the operations of `mcp` and `mcp serve`. */
const narrowing =
  'Narrow the selection with --tag, --operation, --method, --read-only or --exclude-tag.'

/** Text appended to a selection failure, by diagnostic code. */
const selectionHints: Readonly<Record<string, string>> = {
  MCP_TOOL_LIMIT: `${narrowing} --allow-large only lifts the 100-tool acknowledgement; 500 is a fixed limit.`,
  MCP_SELECTION_ACKNOWLEDGEMENT: `Pass --allow-large (or set mcp.allowLarge in the config) to accept up to 500 tools. ${narrowing}`,
}

/** Codes of the parameter adaptations reported beside the skipped operations. */
const adaptationCodes = [
  'MCP_PARAMETER_OMITTED',
  'MCP_PATH_PARAMETER_SYNTHESIZED',
  'MCP_PARAMETER_NAME_DISAMBIGUATED',
  // Not an adaptation, but reported the same way: how `--group-by tag` laid out the embedded SDK.
  tagGroupingSummaryCode,
]

/**
 * Copy a generator diagnostic, keeping the operation id.
 * @param diagnostic - Generator diagnostic.
 * @returns The CLI diagnostic.
 */
const toDiagnostic = (diagnostic: ArtifactDiagnostic): SpecDiagnostic => ({
  code: diagnostic.code,
  severity: diagnostic.severity,
  message: diagnostic.message,
  ...(diagnostic.pointer === undefined ? {} : { pointer: diagnostic.pointer }),
  ...(diagnostic.operationId === undefined
    ? {}
    : { operationId: diagnostic.operationId }),
})

/**
 * The warning that names the skipped operations.
 * @param input - Generator result.
 * @returns One multi-line notice, or none when nothing was skipped.
 */
const skipNotice = (input: McpReportInput): ReadonlyArray<string> => {
  const count = input.skipped.length
  if (count === 0) return []
  const hidden = count - listedSkips
  return [
    [
      `mcp: skipped ${count} of ${count + input.tools} operations that cannot become tools:`,
      ...input.skipped
        .slice(0, listedSkips)
        .map((skip) => `  - ${skip.method} ${skip.path}: ${skip.code}`),
      ...(hidden > 0 ? [`  … and ${hidden} more`] : []),
      '  --json lists each one with its reason; --strict fails instead of skipping.',
    ].join('\n'),
  ]
}

/**
 * The diagnostic that counts the deprecated operations left out.
 * @param input - Generator result.
 * @returns One `info` diagnostic worded for the CLI, with `--include-deprecated` as the remedy and the pointer of the generator's own diagnostic; none when no deprecated operation was left out.
 */
const deprecatedDiagnostic = (
  input: McpReportInput,
): ReadonlyArray<SpecDiagnostic> => {
  if (input.deprecatedOperations.length === 0) return []
  const pointer = input.diagnostics.find(
    (diagnostic) => diagnostic.code === deprecatedSkippedCode,
  )?.pointer
  return [
    {
      code: deprecatedSkippedCode,
      severity: 'info',
      message: deprecatedSkipMessage(
        input.deprecatedOperations,
        'Pass --include-deprecated to generate tools for them.',
      ),
      ...(pointer === undefined ? {} : { pointer }),
    },
  ]
}

/**
 * Build the diagnostics, notices and skip count of one MCP generation.
 * @param input - Tool count, skipped operations and generator diagnostics.
 * @returns The report for the plan.
 */
export const mcpReport = (input: McpReportInput): McpReport => {
  const count = (code: string) =>
    input.diagnostics.filter((diagnostic) => diagnostic.code === code).length
  const omitted = count('MCP_PARAMETER_OMITTED')
  const synthesized = count('MCP_PATH_PARAMETER_SYNTHESIZED')
  // Built once, so the count is reported once in the diagnostics and once on stderr.
  const deprecated = deprecatedDiagnostic(input)
  return {
    skipped: input.skipped.length + input.deprecatedSkipped,
    diagnostics: [
      ...deprecated,
      ...input.skipped.map(
        (skip): SpecDiagnostic => ({
          code: skip.code,
          severity: 'warning',
          message: `Skipped ${skip.method} ${skip.path}: ${skip.message}`,
          pointer: skip.pointer,
          operationId: skip.operationId,
        }),
      ),
      ...input.diagnostics
        .filter((diagnostic) => adaptationCodes.includes(diagnostic.code))
        .map(toDiagnostic),
      ...formattingDiagnostics('mcp', input.formatting),
    ],
    notices: [
      ...skipNotice(input),
      ...deprecated.map(({ message }) => `mcp: ${message}`),
      ...(omitted > 0
        ? [
            `mcp: left ${omitted} optional parameters out of their tools because they have no supported serialization; --json lists them, --strict fails instead.`,
          ]
        : []),
      ...(synthesized > 0
        ? [
            `mcp: ${synthesized} path variables had no declared parameter; each is taken as a required string.`,
          ]
        : []),
    ],
  }
}

/**
 * Name the narrowing flags on a selection-size failure.
 * @param failure - Failure of the `mcp` target.
 * @returns The failure with the hint appended to its detail; any other failure unchanged.
 */
export const explainSelection = (failure: TargetFailed): TargetFailed => {
  const hint = selectionHints[failure.diagnostics[0]?.code ?? '']
  if (failure.phase !== 'selection' || hint === undefined) return failure
  return new TargetFailed({
    target: failure.target,
    phase: failure.phase,
    detail: `${failure.detail} ${hint}`,
    diagnostics: failure.diagnostics,
  })
}
