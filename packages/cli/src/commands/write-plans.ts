/**
 * The step every generating command ends with: commit target plans through
 * `OutputWriter` and report what changed. `convert` uses it for the `openapi`
 * target; each target command adds a plan and calls the same helper, and
 * `generate` passes several plans so one manifest records them all. A plan's
 * notices (such as MCP operations that were skipped) are printed as warnings
 * before the result; `plan-diagnostics.ts` renders the plans' diagnostics.
 */
import * as Effect from 'effect/Effect'
import type { JsonRecord } from '../json.types'
import { OutputWriter } from '../services/output-writer.service'
import type { CommitResult } from '../services/output-writer.types'
import { Reporter } from '../services/reporter.service'
import type { LoadedSpec } from '../services/spec-source.types'
import { withFormatting } from '../targets/format-files'
import type { TargetNameValue } from '../services/config-file.types'
import type { TargetPlan } from '../targets/target.types'
import type { OutputLayout } from '../layout/layout.types'
import type { CommandContext } from './context.types'
import { runDiagnostics } from './plan-diagnostics'

/**
 * List the folders a commit covered.
 * @param result - Commit result.
 * @returns The package folders in the monorepo layout, else the output folder.
 */
const foldersOf = (result: CommitResult): ReadonlyArray<string> =>
  result.packages?.folders.map(({ folder }) => folder) ?? [result.outDir]

/**
 * List the manifests a commit covered.
 * @param result - Commit result.
 * @returns One path per folder of `foldersOf`.
 */
const manifestsOf = (result: CommitResult): ReadonlyArray<string> =>
  result.packages?.folders.map(({ manifest }) => manifest) ?? [result.manifest]

/**
 * Start a commit's lines with what was done.
 * @param result - Commit result.
 * @returns `Would write`, `Wrote` or `Unchanged:`.
 */
const outcome = (result: CommitResult): string => {
  if (result.dryRun) return 'Would write'
  return result.written ? 'Wrote' : 'Unchanged:'
}

/**
 * Name the folder a target's paths are shown in.
 * @param result - Commit result.
 * @param target - Target name.
 * @returns The package folder in the monorepo layout, else the target's own folder.
 */
const shownFolder = (result: CommitResult, target: TargetNameValue): string =>
  result.packages?.folders.find(({ targets }) => targets.includes(target))
    ?.folder ?? target

/**
 * Render a commit as lines, one per created, changed and deleted file.
 * @param result - Commit result.
 * @returns Human-readable lines.
 */
const commitLines = (result: CommitResult): ReadonlyArray<string> => [
  `${outcome(result)} ${foldersOf(result).join(' and ')}`,
  ...result.targets.flatMap((t) => {
    const folder = shownFolder(result, t.target)
    return [
      ...t.created.map((file) => `  + ${folder}/${file}`),
      ...t.changed.map((file) => `  ~ ${folder}/${file}`),
      ...t.deleted.map((file) => `  - ${folder}/${file}`),
      ...(t.unchanged > 0 ? [`  = ${t.target}: ${t.unchanged} unchanged`] : []),
    ]
  }),
  result.dryRun
    ? 'Dry run: nothing was written.'
    : `Manifest: ${manifestsOf(result).join(' and ')}`,
]

/**
 * Build the command's `--json` result.
 * @param result - Commit result.
 * @param plans - Plans that were committed.
 * @param spec - Specification the plans came from.
 * @returns The record; `packages` is only there in the monorepo layout.
 */
const resultData = (
  result: CommitResult,
  plans: ReadonlyArray<TargetPlan>,
  spec: LoadedSpec,
): JsonRecord => ({
  outDir: result.outDir,
  manifest: result.manifest,
  ...(result.packages
    ? {
        packages: result.packages.folders.map(({ folder, manifest }) => ({
          folder,
          manifest,
        })),
      }
    : {}),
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
    ...runDiagnostics(plans, [
      ...result.diagnostics,
      ...(result.packages?.diagnostics ?? []),
    ]),
  ],
})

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
