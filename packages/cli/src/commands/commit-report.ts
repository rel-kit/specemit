/**
 * Turns the result of a commit into what a command shows: the lines of a
 * terminal run and the record of `--json`. `write-plans.ts` uses both for every
 * generating command; the monorepo setup of `init` adds its own edits to them.
 * Pure.
 */
import type { JsonRecord } from '../json.types'
import type { TargetNameValue } from '../services/config-file.types'
import type { CommitResult } from '../services/output-writer.types'
import type { LoadedSpec } from '../services/spec-source.types'
import type { TargetPlan } from '../targets/target.types'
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
export const commitLines = (result: CommitResult): ReadonlyArray<string> => [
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
export const resultData = (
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
 * List every file a commit changed in the monorepo layout.
 * @param result - Commit result.
 * @returns Paths with their package folder, then the manifests; empty when nothing was written.
 */
export const commitFiles = (result: CommitResult): ReadonlyArray<string> =>
  result.written
    ? [
        ...result.targets.flatMap(({ target, created, changed, deleted }) =>
          [...created, ...changed, ...deleted].map(
            (file) => `${shownFolder(result, target)}/${file}`,
          ),
        ),
        ...manifestsOf(result),
      ]
    : []
