/**
 * Runs the OpenAPI validator and decides what its findings mean for
 * generation. Widely used contracts (OpenAI, Vercel, Cloudflare) break rules
 * that do not stop the generators, so a finding is a `warning` that names the
 * failed rule and its pointer unless it breaks the skeleton of the document:
 * a missing or mistyped root member, `info` field or `paths` container. Those
 * stay `INVALID_OPENAPI_DOCUMENT` errors, thrown for the calling workflow to
 * translate. The uploaded and the canonical document are both checked, and a
 * ledger keeps a finding from being reported twice or flooding the report.
 */
import { validate } from '@scalar/openapi-validator'
import type {
  ArtifactDiagnostic,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { workflowFailure } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { ConformanceLedger } from './specification.types'

/** Most conformance warnings reported for one specification. */
const reportLimit = 50

/** Validator wording for a member the dialect does not define. */
const unexpectedMember = /^Property .+ is not expected to be here$/

/**
 * Start tracking conformance findings for one canonicalization run.
 * @returns A ledger with nothing reported or omitted.
 */
export const createConformanceLedger = (): ConformanceLedger => ({
  seen: new Set(),
  omitted: 0,
})

/**
 * Normalize a validator location to a JSON Pointer.
 * @param path - Pointer string or token list from the validator, when given.
 * @returns The pointer; the empty string names the document root.
 */
const toPointer = (path: string | readonly string[] | undefined): string => {
  if (typeof path === 'string') return path
  return (path ?? []).map((token) => `/${token}`).join('')
}

/**
 * Tell whether a finding breaks the document skeleton the generators rely on.
 * @param pointer - JSON Pointer of the finding.
 * @param rule - Validator message for the failed rule.
 * @returns True for a failed rule on the root or one of its direct members,
 * other than an unexpected extra member, which generation ignores.
 */
const isStructural = (pointer: string, rule: string): boolean =>
  pointer.split('/').length <= 2 && !unexpectedMember.test(rule)

/**
 * Validate a document and record its tolerable deviations as warnings.
 * @param document - Uploaded or canonical document; it is not modified.
 * @param diagnostics - Receives one `OPENAPI_CONFORMANCE_WARNING` per new
 * finding until the report limit is reached.
 * @param ledger - Findings already reported in this run; updated in place.
 * @returns Nothing when the document is usable.
 * @throws ArtifactWorkflowError `INVALID_OPENAPI_DOCUMENT`, naming the failed
 * rule and its pointer, for the first finding that breaks the skeleton.
 */
export const checkConformance = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[],
  ledger: ConformanceLedger,
): void => {
  const outcome = validate(document)
  if (outcome.valid) return
  const dialect =
    outcome.version === '2.0'
      ? 'Swagger 2.0'
      : `OpenAPI ${outcome.version ?? 'specification'}`
  const findings = outcome.errors.map((finding) => ({
    pointer: toPointer(finding.path),
    rule: finding.message,
  }))
  const fatal = findings.find((finding) =>
    isStructural(finding.pointer, finding.rule),
  )
  if (fatal)
    throw workflowFailure(
      'INVALID_OPENAPI_DOCUMENT',
      'validate',
      `Document does not conform to ${dialect}: ${fatal.rule}.`,
      fatal.pointer,
    )
  for (const { pointer, rule } of findings) {
    const key = `${pointer} ${rule}`
    if (ledger.seen.has(key)) continue
    ledger.seen.add(key)
    if (ledger.seen.size > reportLimit) {
      ledger.omitted += 1
      continue
    }
    diagnostics.push({
      code: 'OPENAPI_CONFORMANCE_WARNING',
      severity: 'warning',
      phase: 'validate',
      message: `${dialect} rule failed: ${rule}. Generation continues.`,
      pointer,
    })
  }
}

/**
 * Report how many conformance findings were left out of the diagnostics.
 * @param diagnostics - Ordered findings of the canonicalization run.
 * @param ledger - Ledger used for both conformance passes.
 * @returns Nothing; no diagnostic is added when every finding was reported.
 */
export const reportOmittedFindings = (
  diagnostics: ArtifactDiagnostic[],
  ledger: ConformanceLedger,
): void => {
  if (ledger.omitted === 0) return
  diagnostics.push({
    code: 'OPENAPI_CONFORMANCE_WARNINGS_OMITTED',
    severity: 'warning',
    phase: 'validate',
    message: `${ledger.omitted} further conformance findings were not listed; the first ${reportLimit} are shown.`,
  })
}
