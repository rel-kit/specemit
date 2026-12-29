/**
 * The step every generating command ends with: commit target plans through
 * `OutputWriter` and report what changed. `convert` uses it for the `openapi`
 * target; each target command adds a plan and calls the same helper, and
 * `generate` passes several plans so one manifest records them all. A plan's
 * notices (such as MCP operations that were skipped) are printed as warnings
 * before the result.
 */
import * as Effect from 'effect/Effect'
import type { JsonRecord } from '../json.types'
import { OutputWriter } from '../services/output-writer.service'
import type { CommitResult } from '../services/output-writer.types'
import { Reporter } from '../services/reporter.service'
import type { LoadedSpec } from '../services/spec-source.types'
import type { TargetPlan } from '../targets/target.types'
import type { CommandContext } from './context.types'

/**
 * Render a commit as lines, one per created, changed and deleted file.
 * @param result - Commit result.
 * @returns Human-readable lines.
 */
const commitLines = (result: CommitResult): ReadonlyArray<string> => [
  `${result.dryRun ? 'Would write' : result.written ? 'Wrote' : 'Unchanged:'} ${result.outDir}`,
  ...result.targets.flatMap((t) => [
    ...t.created.map((file) => `  + ${t.target}/${file}`),
    ...t.changed.map((file) => `  ~ ${t.target}/${file}`),
    ...t.deleted.map((file) => `  - ${t.target}/${file}`),
    ...(t.unchanged > 0 ? [`  = ${t.target}: ${t.unchanged} unchanged`] : []),
  ]),
  result.dryRun
    ? 'Dry run: nothing was written.'
    : `Manifest: ${result.manifest}`,
]

/**
 * Render the warnings a target raised while planning.
 * @param plan - Plan whose generator may have widened schemas.
 * @returns JSON records naming the target, with the pointer when one is known.
 */
const planDiagnostics = (plan: TargetPlan): ReadonlyArray<JsonRecord> =>
  (plan.diagnostics ?? []).map((d) => ({
    code: d.code,
    severity: d.severity,
    message: d.message,
    target: plan.target,
    ...(d.pointer === undefined ? {} : { pointer: d.pointer }),
    ...(d.operationId === undefined ? {} : { operationId: d.operationId }),
  }))

/**
 * Commit plans and report the outcome.
 * @param command - Command name for the result.
 * @param plans - Plans to write in one transaction.
 * @param spec - Specification the plans came from.
 * @param context - Command context with `--force` and `--dry-run`.
 * @param outDir - Resolved output folder.
 * @returns The commit result; fails with `OutputConflict`, `ManifestInvalid` or `OutputWriteFailed`.
 */
export const writePlans = Effect.fn('cli.writePlans')(function* (
  command: string,
  plans: ReadonlyArray<TargetPlan>,
  spec: LoadedSpec,
  context: CommandContext,
  outDir: string,
) {
  const writer = yield* OutputWriter
  const reporter = yield* Reporter
  const result = yield* writer.commit(plans, spec, {
    outDir,
    force: context.flags.force,
    dryRun: context.flags.dryRun,
  })
  const data: JsonRecord = {
    outDir: result.outDir,
    manifest: result.manifest,
    dryRun: result.dryRun,
    written: result.written,
    targets: result.targets.map((t, index) => ({
      target: t.target,
      created: t.created,
      changed: t.changed,
      deleted: t.deleted,
      unchanged: t.unchanged,
      summary: plans[index]?.summary ?? {},
    })),
    diagnostics: [
      ...spec.canonical.diagnostics.map((d) => ({
        code: d.code,
        severity: d.severity,
        message: d.message,
        ...(d.pointer === undefined ? {} : { pointer: d.pointer }),
        ...(d.operationId === undefined ? {} : { operationId: d.operationId }),
      })),
      ...plans.flatMap((plan) => planDiagnostics(plan)),
    ],
  }
  yield* Effect.forEach(
    plans.flatMap((plan) => plan.notices ?? []),
    (notice) => reporter.warn(notice),
    { discard: true },
  )
  yield* reporter.result({ command, lines: commitLines(result), data })
  return result
})
