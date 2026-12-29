/**
 * Carries the validator emitter's findings into the SDK client's issue list.
 * `oop.ts` builds one emitter per resource group plus one for the shared
 * schemas, so a component schema used by several groups reports the same
 * widened constraint more than once. This module converts each finding to a
 * non-blocking `GenerationIssue` and keeps one per code and pointer (the
 * response-side finding is renamed, because the emitter's own code names the
 * MCP target and the `sdk` and `docs` steps are not MCP), so the
 * caller of the generator sees every widened location exactly once and
 * generation is never blocked by them.
 */
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import { outputConstraintNotEnforced } from './schemaEmitter.diagnostics'
import type { SchemaDiagnostic } from './schemaEmitter.types'

/** Code the SDK reports for a response-side constraint its validator does not enforce. */
export const sdkOutputConstraintNotEnforced =
  'SCHEMA_OUTPUT_CONSTRAINT_NOT_ENFORCED'

/**
 * Name an emitter finding for the SDK.
 * @param code - Code the emitter recorded.
 * @returns `SCHEMA_OUTPUT_CONSTRAINT_NOT_ENFORCED` for the response-side code, which the emitter names after the MCP target that also uses it; every other code unchanged.
 */
const issueCode = (code: string): string =>
  code === outputConstraintNotEnforced ? sdkOutputConstraintNotEnforced : code

/**
 * Convert an emitter finding to a generation issue.
 * @param diagnostic - Warning produced while a validator was emitted.
 * @returns A non-blocking warning with the same message and pointer, and the code from `issueCode`.
 */
const toIssue = (diagnostic: SchemaDiagnostic): GenerationIssue => ({
  blocking: false,
  code: issueCode(diagnostic.code),
  message: diagnostic.message,
  severity: 'warning',
  sourceLocation: { kind: 'schema', pointer: diagnostic.pointer },
})

/**
 * Identity of an issue for de-duplication.
 * @param code - Stable issue code.
 * @param pointer - JSON Pointer the issue refers to, if any.
 * @returns A key equal for two reports of the same finding.
 */
const issueKey = (code: string, pointer: string | undefined): string =>
  `${code} ${pointer ?? ''}`

/**
 * Append emitter findings to a client's issues.
 * @param client - SDK client being generated; its `issues` array is replaced
 * by one that also holds the new warnings.
 * @param diagnostics - Findings of the emitters used for one artifact.
 * @returns Nothing; findings already present on the client are skipped.
 */
export const recordSchemaDiagnostics = (
  client: Client,
  diagnostics: ReadonlyArray<SchemaDiagnostic>,
): void => {
  const issues = [...(client.issues ?? [])]
  const known = new Set(
    issues.map((item) => issueKey(item.code, item.sourceLocation?.pointer)),
  )
  for (const diagnostic of diagnostics) {
    const key = issueKey(issueCode(diagnostic.code), diagnostic.pointer)
    if (known.has(key)) continue
    known.add(key)
    issues.push(toIssue(diagnostic))
  }
  client.issues = issues
}
