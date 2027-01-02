/**
 * The step every generating command ends with: commit target plans through
 * `OutputWriter` and report what changed. `convert` uses it for the `openapi`
 * target; each target command adds a plan and calls the same helper, and
 * `generate` passes several plans so one manifest records them all. A plan's
 * notices (such as MCP operations that were skipped) are printed as warnings
 * before the result, which `commit-report.ts` renders.
 */
import * as Effect from 'effect/Effect'
import { OutputWriter } from '../services/output-writer.service'
import { Reporter } from '../services/reporter.service'
import type { LoadedSpec } from '../services/spec-source.types'
import { withFormatting } from '../targets/format-files'
import type { TargetPlan } from '../targets/target.types'
import type { OutputLayout } from '../layout/layout.types'
import type { CommandContext } from './context.types'
import { commitLines, resultData } from './commit-report'

/**
 * Commit plans and report the outcome.
 * @param command - Command name for the result.
 * @param plans - Plans to write in one transaction.
 * @param spec - Specification the plans came from.
 * @param context - Command context with `--force` and `--dry-run`.
 * @param outDir - Resolved output folder.
 * @param layout - Layout of the run.
 * @returns The commit result; fails with `OutputConflict`, `ManifestInvalid` or `OutputWriteFailed`.
 */
export const writePlans = Effect.fn('cli.writePlans')(function* (
  command: string,
  plans: ReadonlyArray<TargetPlan>,
  spec: LoadedSpec,
  context: CommandContext,
  outDir: string,
  layout: OutputLayout,
) {
  const writer = yield* OutputWriter
  const reporter = yield* Reporter
  const result = yield* writer
    .commit(plans, spec, {
      outDir,
      force: context.flags.force,
      dryRun: context.flags.dryRun,
      layout,
    })
    // The manifest is laid out by the run's formatter, like the planned files.
    .pipe(withFormatting(context.format))
  const kept = result.packages?.diagnostics ?? []
  const data = resultData(result, plans, spec)
  yield* Effect.forEach(
    [
      ...plans.flatMap((plan) => plan.notices ?? []),
      ...kept.map(({ message }) => message),
    ],
    (notice) => reporter.warn(notice),
    { discard: true },
  )
  yield* reporter.result({ command, lines: commitLines(result), data })
  return result
})
