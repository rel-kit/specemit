/**
 * The first half of a commit, which changes nothing on disk: plans are grouped
 * by the folder that gets their manifest, and each folder is read, compared
 * and checked. In the monorepo layout there are two such folders, so all of
 * them are prepared before the first one is written. A package folder also
 * holds the user's files and `node_modules`; there only the paths the plans
 * write are looked at, and an existing `package.json` keeps its entries
 * (`output-writer.package-json.ts`).
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { OutputConflict, UsageError } from '../errors'
import { placeTarget, recordedLayout } from '../layout/layout'
import type { OutputLayout } from '../layout/layout.types'
import { manifestFileName, readManifest } from '../manifest/manifest'
import { buildManifest } from '../manifest/manifest.build'
import { encodeManifest } from '../manifest/manifest.encode'
import type { TargetPlan } from '../targets/target.types'
import { diffPlan } from './output-writer.diff'
import { keepPackageEntries } from './output-writer.package-json'
import { sortPaths } from './output-writer.plan'
import type {
  CommitOptions,
  OutputWriterDeps,
  PackagePlans,
  PlacedPlan,
  PreparedPackage,
  TargetDiff,
} from './output-writer.types'
import type { LoadedSpec } from './spec-source.types'

/**
 * Group plans by the folder that gets their manifest.
 * @param layout - Layout of the run.
 * @param outDir - Output folder as the user gave it.
 * @param plans - Plans with the targets' own paths.
 * @returns One group per folder, in plan order, with paths as the manifest records them.
 */
export const groupPlans = (
  layout: OutputLayout,
  outDir: string,
  plans: ReadonlyArray<TargetPlan>,
): ReadonlyArray<PackagePlans> => {
  const groups = new Map<string, PlacedPlan[]>()
  for (const plan of plans) {
    const { root, folder, prefix } = placeTarget(layout, outDir, plan.target)
    const files = plan.files.map((file) => ({
      ...file,
      path: `${prefix}${file.path}`,
    }))
    groups.set(root, [...(groups.get(root) ?? []), { ...plan, folder, files }])
  }
  return [...groups].map(([root, placed]) => ({ root, plans: placed }))
}

/**
 * Stop when files the manifest does not list are in the way.
 * @param deps - Platform services.
 * @param root - Folder as the user gave it.
 * @param diffs - Diffs of the targets being written there.
 * @param options - `--force` and the layout.
 * @returns Success when nothing is in the way or `--force` covers it; otherwise `OutputConflict` (exit 2). A `package.json` in the monorepo layout is never covered, because replacing it would take over another package.
 */
const assertOwnership = (
  deps: OutputWriterDeps,
  root: string,
  diffs: ReadonlyArray<TargetDiff>,
  { force, layout }: CommitOptions,
) => {
  const inPackage = layout?.kind === 'monorepo'
  const unowned = sortPaths(
    diffs.flatMap((diff) =>
      diff.unowned.map((file) =>
        inPackage ? deps.path.join(root, file) : `${diff.folder}/${file}`,
      ),
    ),
  )
  const manifest = deps.path.join(root, 'package.json')
  const final = inPackage && unowned.includes(manifest)
  if (final && force)
    return Effect.fail(new OutputConflict({ files: [manifest], final }))
  return unowned.length === 0 || force
    ? Effect.void
    : Effect.fail(new OutputConflict({ files: unowned, final }))
}

/**
 * Read, compare and check one folder.
 * @param deps - Platform services.
 * @param group - Folder and the plans that go there.
 * @param spec - Specification the plans came from.
 * @param options - Commit options.
 * @param cwd - Absolute working directory.
 * @returns What applying it would do; fails when the folder belongs to the other layout or files are in the way.
 */
export const preparePackage = Effect.fn('OutputWriter.preparePackage')(
  function* (
    deps: OutputWriterDeps,
    group: PackagePlans,
    spec: LoadedSpec,
    options: CommitOptions,
    cwd: string,
  ) {
    const layout = options.layout ?? { kind: 'separate' }
    const directory = deps.path.resolve(cwd, group.root)
    const manifestDisplay = deps.path.join(group.root, manifestFileName)
    const onDisk = yield* readManifest(
      deps.fs,
      deps.path.join(directory, manifestFileName),
      manifestDisplay,
    )
    if (Option.isSome(onDisk) && onDisk.value.layout !== recordedLayout(layout))
      return yield* new UsageError({
        detail: `${manifestDisplay} was written ${layout.kind === 'monorepo' ? 'without' : 'with'} layout: "monorepo" in the configuration. Use the same layout, or another output folder.`,
      })
    const state = yield* keepPackageEntries(deps, group, directory, onDisk)
    const diffs = yield* Effect.forEach(state.plans, (plan) =>
      diffPlan(deps, group, directory, plan, state.manifest, layout),
    )
    yield* assertOwnership(deps, group.root, diffs, options)
    const context = { outDir: directory, cwd, layout: recordedLayout(layout) }
    const manifest = encodeManifest(
      buildManifest(onDisk, spec, state.plans, context, deps.path),
    )
    const same = Option.exists(onDisk, (m) => encodeManifest(m) === manifest)
    const filesChange = diffs.some(
      (d) => d.created.length + d.changed.length + d.deleted.length > 0,
    )
    return {
      root: group.root,
      plans: state.plans,
      directory,
      manifestDisplay,
      manifest,
      diffs,
      changes: filesChange || !same,
      diagnostics: state.diagnostics,
    } satisfies PreparedPackage
  },
)
