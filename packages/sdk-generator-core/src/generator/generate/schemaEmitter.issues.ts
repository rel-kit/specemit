/**
 * Carries the validator emitter's findings into the SDK client's issue list.
 * `oop.ts` builds one emitter per resource group plus one for the shared
 * schemas, so a component schema used by several groups reports the same
 * widened constraint more than once. This module converts each finding to a
 * non-blocking `GenerationIssue` and keeps one per code and pointer, so the
 * caller of the generator sees every widened location exactly once and
 * generation is never blocked by them.
 */
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import type { SchemaDiagnostic } from './schemaEmitter.types'

/**
 * Convert an emitter finding to a generation issue.
 * @param diagnostic - Warning produced while a validator was emitted.
 * @returns A non-blocking warning with the same code, message and pointer.
 */
const toIssue = (diagnostic: SchemaDiagnostic): GenerationIssue => ({
  blocking: false,
  code: diagnostic.code,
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
    const key = issueKey(diagnostic.code, diagnostic.pointer)
    if (known.has(key)) continue
    known.add(key)
    issues.push(toIssue(diagnostic))
  }
  client.issues = issues
}
