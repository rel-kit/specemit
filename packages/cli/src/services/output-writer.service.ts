/**
 * The `OutputWriter` service: the only code that writes generated output. One
 * `commit` takes one or several target plans and the loaded specification,
 * reads the previous `specemit.manifest.json`, refuses to touch target folders
 * holding files the manifest does not list (unless `--force`, which writes
 * around them without adopting them), computes the create/change/delete set
 * (an owned file edited or deleted on disk counts as changed and is restored), and either reports it (`--dry-run`) or applies it
 * through a staged write that moves the manifest (laid out by
 * `formatManifestText`) into place last. A run whose
 * files and manifest are unchanged writes nothing. The Layer captures the
 * platform `FileSystem` and `Path` when built.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Option from 'effect/Option'
import * as Path from 'effect/Path'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { OutputConflict } from '../errors'
import { manifestFileName, readManifest } from '../manifest/manifest'
import { buildManifest } from '../manifest/manifest.build'
import { encodeManifest } from '../manifest/manifest.encode'
import { formatManifestText } from '../manifest/manifest.format'
import type { ManifestDocument } from '../manifest/manifest.types'
import type { TargetPlan } from '../targets/target.types'
import { applyCommit, listFiles } from './output-writer.disk'
import { hashFilesOnDisk } from './output-writer.hashes'
import { diffTarget, isSafeRelativePath, sortPaths } from './output-writer.plan'
import type {
  CommitOptions,
  CommitResult,
  OutputWriterDeps,
  OutputWriterShape,
  TargetDiff,
} from './output-writer.types'
import type { LoadedSpec } from './spec-source.types'
import { WorkingDirectory } from './working-directory'
export type * from './output-writer.types'

/**
 * Diff every plan against the previous manifest and its folder on disk.
 * @param deps - Platform services.
 * @param outDir - Absolute output folder.
 * @param display - Output folder as given, for messages.
 * @param plans - Plans being committed.
 * @param previous - Previous manifest, if any.
 * @returns One diff per plan, in plan order; an unsafe plan path is a defect.
 */
const diffPlans = (
  deps: OutputWriterDeps,
  outDir: string,
  display: string,
  plans: ReadonlyArray<TargetPlan>,
  previous: Option.Option<ManifestDocument>,
) =>
  Effect.forEach(plans, (plan) =>
    Effect.gen(function* () {
      const unsafe = plan.files.find((file) => !isSafeRelativePath(file.path))
      if (unsafe)
        return yield* Effect.die(
          new Error(
            `Target ${plan.target} planned an unsafe path: ${unsafe.path}`,
          ),
        )
      const directory = deps.path.join(outDir, plan.target)
      const shown = deps.path.join(display, plan.target)
      const onDisk = yield* listFiles(deps, directory, shown)
      const record = Option.flatMapNullishOr(
        previous,
        (manifest) => manifest.targets[plan.target],
      )
      const owned = new Set(
        Option.match(record, {
          onNone: () => [],
          onSome: (r) => r.files.map((file) => file.path),
        }),
      )
      const planned = new Set(plan.files.map((file) => file.path))
      const toHash = onDisk.filter((p) => owned.has(p) && planned.has(p))
      const hashes = yield* hashFilesOnDisk(deps, directory, shown, toHash)
      return diffTarget(plan, record, onDisk, hashes)
    }),
  )

/**
 * Stop when any target folder holds files the manifest does not list.
 * @param diffs - Diffs of the targets being written.
 * @param force - Whether `--force` was passed.
 * @returns Success when there is nothing unowned or `--force` was passed; otherwise `OutputConflict` (exit 2).
 */
const assertOwnership = (diffs: ReadonlyArray<TargetDiff>, force: boolean) => {
  const unowned = sortPaths(
    diffs.flatMap((diff) =>
      diff.unowned.map((file) => `${diff.target}/${file}`),
    ),
  )
  return unowned.length === 0 || force
    ? Effect.void
    : Effect.fail(new OutputConflict({ files: unowned }))
}

/**
 * Drop the internal `unowned` list from a diff for reporting.
 * @param diff - Full diff.
 * @returns The public change set.
 */
const changesOf = ({ unowned: _unowned, ...changes }: TargetDiff) => changes

/**
 * Commit plans: read the previous manifest, check ownership, diff, and write
 * unless this is a dry run or nothing changed.
 * @param deps - Platform services.
 * @param plans - Targets to write.
 * @param spec - Specification they came from.
 * @param options - Output folder, `--force` and `--dry-run`.
 * @returns What changed per target and whether anything was written.
 */
const commitPlans = Effect.fn('OutputWriter.commitPlans')(function* (
  deps: OutputWriterDeps,
  plans: ReadonlyArray<TargetPlan>,
  spec: LoadedSpec,
  options: CommitOptions,
) {
  const cwd = yield* WorkingDirectory
  const outDir = deps.path.resolve(cwd, options.outDir)
  const manifestDisplay = deps.path.join(options.outDir, manifestFileName)
  const manifestPath = deps.path.join(outDir, manifestFileName)
  const previous = yield* readManifest(deps.fs, manifestPath, manifestDisplay)
  const diffs = yield* diffPlans(deps, outDir, options.outDir, plans, previous)
  yield* assertOwnership(diffs, options.force)
  const encoded = encodeManifest(
    buildManifest(previous, spec, plans, { outDir, cwd }, deps.path),
  )
  const filesChange = diffs.some(
    (d) => d.created.length + d.changed.length + d.deleted.length > 0,
  )
  const manifestChanges = Option.match(previous, {
    onNone: () => true,
    onSome: (manifest) => encodeManifest(manifest) !== encoded,
  })
  const written = !options.dryRun && (filesChange || manifestChanges)
  // A manifest that is not written is not formatted, so it has nothing to report.
  const laidOut = written
    ? yield* formatManifestText(encoded)
    : { text: encoded, diagnostics: [] }
  if (written)
    yield* applyCommit(
      deps,
      outDir,
      plans,
      diffs,
      laidOut.text,
      manifestDisplay,
    )
  const result: CommitResult = {
    outDir: options.outDir,
    manifest: manifestDisplay,
    dryRun: options.dryRun,
    written,
    targets: diffs.map(changesOf),
    diagnostics: laidOut.diagnostics,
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
