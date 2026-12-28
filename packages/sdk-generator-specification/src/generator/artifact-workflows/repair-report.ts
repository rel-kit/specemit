/**
 * Bookkeeping for document repairs. A repair can touch thousands of nodes (the
 * Kubernetes contract repeats one Swagger field on 1,175 operations), so each
 * kind of repair counts its occurrences in a tally and is reported once, with
 * the pointer of the first node it changed. The repair modules own the tallies;
 * this module only counts and formats.
 */
import type { ArtifactDiagnostic } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { RepairNotice, RepairTally } from './specification.types'

/**
 * Start counting one kind of repair.
 * @returns A tally with no occurrences.
 */
export const createTally = (): RepairTally => ({ count: 0 })

/**
 * Count one repaired node.
 * @param tally - Tally of the repair that was applied.
 * @param pointer - JSON Pointer of the node that was changed.
 * @returns Nothing; the tally is updated in place.
 */
export const noteRepair = (tally: RepairTally, pointer: string): void => {
  tally.count += 1
  tally.first ??= pointer
}

/**
 * Append the diagnostic for a repair that was applied at least once.
 * @param diagnostics - Ordered findings of the canonicalization run.
 * @param notice - Code, severity and sentence describing the repair.
 * @param tally - Occurrences counted while the document was walked.
 * @returns Nothing; no diagnostic is added for an unused repair.
 */
export const reportRepair = (
  diagnostics: ArtifactDiagnostic[],
  notice: RepairNotice,
  tally: RepairTally,
): void => {
  if (tally.count === 0) return
  const occurrences =
    tally.count === 1
      ? ''
      : ` (${tally.count} occurrences; the first is shown.)`
  diagnostics.push({
    code: notice.code,
    severity: notice.severity,
    phase: 'normalize',
    message: `${notice.message}${occurrences}`,
    pointer: tally.first,
    ...(notice.dropped ? { dropped: true } : {}),
  })
}
