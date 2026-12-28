/**
 * Shapes the diagnostics of a failed target for `target.failure.ts`. Two rules
 * live here. A generator that rejects its output can report hundreds of issues
 * (one per duplicate identifier, for example); `issueFailure` lists the first
 * `maxFailureDiagnostics`, errors before warnings, and closes with one summary
 * entry, and trims the failure text the same way. The shared type-check
 * verifier reports `MCP_TYPECHECK_*` codes for every target; `targetCode`
 * renames them after the target that ran, and leaves the mcp target's codes
 * unchanged. Both functions are pure.
 */
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import type { SpecDiagnostic } from '../errors.types'

/** Most issues listed for one failed target before the summary entry. */
export const maxFailureDiagnostics = 20

/** Code of the entry that reports how many issues were left out. */
export const truncatedCode = 'diagnostics-truncated'

/** Prefix of the verifier's codes, named after the target it was written for. */
const verifierPrefix = 'MCP_TYPECHECK_'

/**
 * Name a verifier code after the target that ran.
 * @param target - Target name, such as `sdk`, `scalar` or `mcp`.
 * @param code - Diagnostic code from the generator.
 * @returns `SDK_TYPECHECK_FAILED` for `MCP_TYPECHECK_FAILED` on the sdk target; any other code, and every code of the mcp target, unchanged.
 */
export const targetCode = (target: string, code: string): string =>
  target !== 'mcp' && code.startsWith(verifierPrefix)
    ? `${target.toUpperCase()}_TYPECHECK_${code.slice(verifierPrefix.length)}`
    : code

/**
 * Convert one generator issue.
 * @param issue - Issue reported by the SDK or docs generator.
 * @returns The CLI diagnostic with the issue's code, message and pointer.
 */
const toDiagnostic = (issue: GenerationIssue): SpecDiagnostic => ({
  code: issue.code,
  severity: issue.severity === 'error' ? 'error' : 'warning',
  message: issue.message,
  pointer: issue.sourceLocation?.pointer,
})

/**
 * Build the diagnostics and text of a failed generation.
 * @param issues - Every issue of the failed run, in generator order.
 * @param message - The generator's failure text: a heading followed by one line per issue.
 * @returns At most `maxFailureDiagnostics` diagnostics plus a summary entry when issues were left out, and the text cut to the heading and as many issue lines.
 */
export const issueFailure = (
  issues: ReadonlyArray<GenerationIssue>,
  message: string,
): {
  /** Listed diagnostics, errors first, then the summary entry if any. */
  readonly diagnostics: ReadonlyArray<SpecDiagnostic>
  /** Failure text limited to the listed issues. */
  readonly detail: string
} => {
  const ordered = [
    ...issues.filter((issue) => issue.severity === 'error'),
    ...issues.filter((issue) => issue.severity !== 'error'),
  ]
  const hidden = ordered.length - maxFailureDiagnostics
  if (hidden <= 0) {
    return { diagnostics: ordered.map(toDiagnostic), detail: message }
  }
  const summary = `${hidden} more issues are not listed (${ordered.length} in total).`
  return {
    diagnostics: [
      ...ordered.slice(0, maxFailureDiagnostics).map(toDiagnostic),
      { code: truncatedCode, severity: 'info', message: summary },
    ],
    detail: [
      ...message.split('\n').slice(0, maxFailureDiagnostics + 1),
      `- ${summary}`,
    ].join('\n'),
  }
}
