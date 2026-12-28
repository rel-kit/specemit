/**
 * Turns the SDK generator's non-blocking issues into CLI diagnostics. The
 * generator records a warning when it widens a schema it cannot express
 * exactly (a keyword without a TypeScript or validator counterpart); those
 * warnings travel on the dry-run client the `sdk` and `docs` targets build.
 * The targets attach them to their `TargetPlan`, and `writePlans` prints them
 * in the command result next to the specification's own diagnostics. Blocking
 * issues never reach this module: they fail the target through `issuesFailed`.
 */
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import type { SpecDiagnostic } from '../errors.types'

/**
 * Select the warnings of a generated client.
 * @param issues - Issues recorded on the client; absent when it has none.
 * @returns One diagnostic per non-blocking issue, in generator order, with
 * the JSON Pointer of the schema or operation when the generator knows it.
 */
export const issueDiagnostics = (
  issues: ReadonlyArray<GenerationIssue> | undefined,
): ReadonlyArray<SpecDiagnostic> =>
  (issues ?? [])
    .filter((issue) => !issue.blocking)
    .map((issue) => ({
      code: issue.code,
      severity: issue.severity,
      message: issue.message,
      pointer: issue.sourceLocation?.pointer,
    }))
