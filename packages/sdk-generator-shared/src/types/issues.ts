import type {
  GenerationIssueSeverity,
  GenerationIssueSourceKind,
  GenerationIssueSourceLocation,
  GenerationIssue,
} from './issues.types'
export type {
  GenerationIssueSeverity,
  GenerationIssueSourceKind,
  GenerationIssueSourceLocation,
  GenerationIssue,
} from './issues.types'

/**
 * Test blocking issue under the portable generator contract.
 * @param issue - Generation diagnostic to retain or classify.
 * @returns True when the documented predicate holds; false otherwise.
 */
export const isBlockingIssue = (issue: GenerationIssue): boolean =>
  issue.blocking || issue.severity === 'error'

/**
 * Test blocking issues under the portable generator contract.
 * @param issues - Ordered generation diagnostics retaining their stable public shapes.
 * @returns True when the documented predicate holds; false otherwise.
 */
export const hasBlockingIssues = (
  issues: readonly GenerationIssue[] = [],
): boolean => issues.some(isBlockingIssue)

/**
 * Runtime domain representation for portable generator contracts.
 */
export class GenerationIssuesError extends Error {
  /**
   * Generation issues retained with their existing public diagnostic shape.
   */
  public readonly issues: readonly GenerationIssue[]

  /**
   * function Object() { [native code] }
   * @param issues - Ordered generation diagnostics retaining their stable public shapes.
   * @param message - Human-readable diagnostic text; telemetry omits sensitive payloads.
   * @returns An initialized instance with the supplied dependencies.
   */
  public constructor(
    issues: readonly GenerationIssue[],
    message = createGenerationIssuesMessage(issues),
  ) {
    super(message)
    this.name = 'GenerationIssuesError'
    this.issues = issues
  }
}

/**
 * Build generation issues message while retaining the portable generator contracts conventions.
 * @param issues - Ordered generation diagnostics retaining their stable public shapes.
 * @returns The `string` result.
 */
export const createGenerationIssuesMessage = (
  issues: readonly GenerationIssue[],
): string => {
  const blockingIssues = issues.filter(isBlockingIssue)

  /**
   * Messages for portable generator contracts.
   */
  const messages = (blockingIssues.length ? blockingIssues : issues).map(
    (issue) => `- [${issue.code}] ${issue.message}`,
  )

  return ['SDK generation failed with blocking issues.', ...messages].join('\n')
}

/**
 * Throw if blocking issues for portable generator contracts.
 * @param issues - Ordered generation diagnostics retaining their stable public shapes.
 * @returns Completion after the synchronous state change or validation.
 */
export const throwIfBlockingIssues = (
  issues: readonly GenerationIssue[] = [],
): void => {
  if (hasBlockingIssues(issues)) {
    throw new GenerationIssuesError(issues)
  }
}
