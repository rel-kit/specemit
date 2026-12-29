/**
 * Renders the diagnostics target plans raised, for the JSON result of a
 * generating command (`write-plans.ts`). Each entry names the target whose
 * generator raised it.
 *
 * `generate` runs several targets over one specification, and `sdk`, `docs`
 * and `mcp` each parse the SDK's layout. What they say about that layout (the
 * `--group-by tag` note, a renamed method, a renamed resource) is the same
 * fact every time, so `runDiagnostics` reports it once per run, under the
 * first target that raised it. Other findings stay per target: a schema one
 * target widened is that target's own finding. The manifest's own formatting
 * diagnostics come last and name no target. Pure functions.
 */
import { nestedResourceRenameCode } from '@specemit/sdk-generator-core/generator/generate/nestedResourceNames'
import {
  methodRenameCode,
  tagGroupingSummaryCode,
} from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping.constants'
import type { SpecDiagnostic } from '../errors.types'
import type { JsonRecord } from '../json.types'
import type { TargetPlan } from '../targets/target.types'

/** Codes that describe the SDK's layout, which every SDK-reading target reports alike. */
const layoutCodes: ReadonlyArray<string> = [
  tagGroupingSummaryCode,
  methodRenameCode,
  nestedResourceRenameCode,
]

/**
 * Render one diagnostic of a plan.
 * @param target - Target whose generator raised it.
 * @param diagnostic - The finding.
 * @returns A JSON record naming the target, with the pointer and operation id when known.
 */
const record = (target: string, diagnostic: SpecDiagnostic): JsonRecord => ({
  code: diagnostic.code,
  severity: diagnostic.severity,
  message: diagnostic.message,
  target,
  ...(diagnostic.pointer === undefined ? {} : { pointer: diagnostic.pointer }),
  ...(diagnostic.operationId === undefined
    ? {}
    : { operationId: diagnostic.operationId }),
})

/**
 * Render the diagnostics of plans, leaving out repeated layout findings.
 * @param plans - Plans in the order their targets ran.
 * @returns One record per diagnostic, in plan order; a finding about the SDK's layout that an earlier target already raised with the same code, message and pointer is left out.
 */
const planDiagnostics = (
  plans: ReadonlyArray<TargetPlan>,
): ReadonlyArray<JsonRecord> => {
  const reported = new Set<string>()
  return plans.flatMap((plan) =>
    (plan.diagnostics ?? []).flatMap((diagnostic) => {
      if (!layoutCodes.includes(diagnostic.code))
        return [record(plan.target, diagnostic)]
      const key = [
        diagnostic.code,
        diagnostic.message,
        diagnostic.pointer,
      ].join('\n')
      if (reported.has(key)) return []
      reported.add(key)
      return [record(plan.target, diagnostic)]
    }),
  )
}

/**
 * Render the diagnostics of one run.
 * @param plans - Plans in the order their targets ran.
 * @param manifest - Diagnostics of writing the manifest (`CommitResult.diagnostics`); none by default.
 * @returns The plans' records, then one record per manifest diagnostic, which carries no `target`.
 */
export const runDiagnostics = (
  plans: ReadonlyArray<TargetPlan>,
  manifest: ReadonlyArray<SpecDiagnostic> = [],
): ReadonlyArray<JsonRecord> => [
  ...planDiagnostics(plans),
  ...manifest.map(({ code, severity, message }) => ({
    code,
    severity,
    message,
  })),
]
