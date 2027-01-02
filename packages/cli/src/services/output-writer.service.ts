/**
 * The `OutputWriter` service: the only code that writes generated output. One
 * `commit` takes one or several target plans and the loaded specification and
 * works per folder that holds a manifest: the output folder, or the two
 * packages of the monorepo layout. `output-writer.prepare.ts` reads the
 * previous `specemit.manifest.json`, refuses to touch files the manifest does
 * not list (unless `--force`, which writes around them without adopting them)
 * and computes the create/change/delete set (an owned file edited or deleted
 * on disk counts as changed and is restored) for every folder first. Then the
 * commit either reports it (`--dry-run`) or applies each folder through a
 * staged write that moves the manifest (laid out by `formatManifestText`) into
 * place last. A folder whose files and manifest are unchanged is not written.
 * The Layer captures the platform `FileSystem` and `Path` when built.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { separateLayout } from '../layout/layout'
import { manifestFileName } from '../manifest/manifest'
import { formatManifestText } from '../manifest/manifest.format'
import type { TargetPlan } from '../targets/target.types'
import { applyCommit } from './output-writer.disk'
import { groupPlans, preparePackage } from './output-writer.prepare'
import type {
  CommitOptions,
  CommitResult,
  OutputWriterDeps,
  OutputWriterShape,
  PreparedPackage,
  TargetChanges,
  TargetDiff,
} from './output-writer.types'
import type { LoadedSpec } from './spec-source.types'
import { WorkingDirectory } from './working-directory'
export type * from './output-writer.types'

/**
 * Drop what only the writer needs from a diff.
 * @param diff - Full diff.
 * @returns The public change set.
 */
const changesOf = ({
  unowned: _unowned,
  folder: _folder,
  ...changes
}: TargetDiff): TargetChanges => changes

/**
 * Write one prepared folder, with its manifest laid out by the run's formatter.
 * @param deps - Platform services.
 * @param prepared - Folder from `preparePackage`.
 * @returns Diagnostics of formatting the manifest; `OutputWriteFailed` when writing fails.
 */
const applyPackage = Effect.fn('OutputWriter.applyPackage')(function* (
  deps: OutputWriterDeps,
  prepared: PreparedPackage,
) {
  const { text, diagnostics } = yield* formatManifestText(prepared.manifest)
  yield* applyCommit(
    deps,
    prepared.directory,
    prepared.plans,
    prepared.diffs,
    text,
    prepared.manifestDisplay,
  )
  return diagnostics
})

/**
 * Describe the package folders of a monorepo commit.
 * @param prepared - Every folder of the commit.
 * @returns The folders and what their `package.json` keeps or gains.
 */
const packagesOf = (
  prepared: ReadonlyArray<PreparedPackage>,
): NonNullable<CommitResult['packages']> => ({
  folders: prepared.map(({ root, manifestDisplay, plans }) => ({
    folder: root,
    manifest: manifestDisplay,
    targets: plans.map((plan) => plan.target),
  })),
  diagnostics: prepared.flatMap((folder) => folder.diagnostics),
})

/**
 * Commit plans: prepare every folder, then write those that change unless this
 * is a dry run.
 * @param deps - Platform services.
 * @param plans - Targets to write.
 * @param spec - Specification they came from.
 * @param options - Output folder, layout, `--force` and `--dry-run`.
 * @returns What changed per target and whether anything was written.
 */
const commitPlans = Effect.fn('OutputWriter.commitPlans')(function* (
  deps: OutputWriterDeps,
  plans: ReadonlyArray<TargetPlan>,
  spec: LoadedSpec,
  options: CommitOptions,
) {
  const cwd = yield* WorkingDirectory
  const layout = options.layout ?? separateLayout
  const prepared = yield* Effect.forEach(
    groupPlans(layout, options.outDir, plans),
    (group) => preparePackage(deps, group, spec, options, cwd),
  )
  const changing = options.dryRun ? [] : prepared.filter((p) => p.changes)
  const diagnostics = yield* Effect.forEach(changing, (folder) =>
    applyPackage(deps, folder),
  )
  const diffs = new Map(
    prepared.flatMap((p) => p.diffs).map((diff) => [diff.target, diff]),
  )
  const result: CommitResult = {
    outDir: options.outDir,
    manifest: deps.path.join(options.outDir, manifestFileName),
    dryRun: options.dryRun,
    written: changing.length > 0,
    targets: plans.flatMap(({ target }) => {
      const diff = diffs.get(target)
      return diff ? [changesOf(diff)] : []
    }),
    diagnostics: diagnostics.flat(),
    ...(layout.kind === 'monorepo' ? { packages: packagesOf(prepared) } : {}),
  }
  return result
})

/** Writes target plans and the manifest; see `OutputWriterShape`. */
export class OutputWriter extends Context.Service<
  OutputWriter,
  OutputWriterShape
>()('specemit/cli/OutputWriter', {
  make: Effect.gen(function* () {
    const deps: OutputWriterDeps = {
      fs: yield* FileSystem.FileSystem,
      path: yield* Path.Path,
    }

    /**
     * Commit plans; see `commitPlans`.
     * @param plans - Targets to write.
     * @param spec - Specification they came from.
     * @param options - Output folder, `--force` and `--dry-run`.
     * @returns The commit result.
     */
    const commit = Effect.fn('OutputWriter.commit')(
      (
        plans: ReadonlyArray<TargetPlan>,
        spec: LoadedSpec,
        options: CommitOptions,
      ) => commitPlans(deps, plans, spec, options),
      (effect) => observeOperation('OutputWriter.commit', effect, 'Debug'),
    )

    return { commit } satisfies OutputWriterShape
  }),
}) {
  /** Live Layer; needs the platform `FileSystem` and `Path`. */
  static readonly layer = Layer.effect(this, this.make)
}
