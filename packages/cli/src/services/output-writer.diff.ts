/**
 * Reads the disk state one target plan is compared with. In the default layout
 * a target owns its folder, so every file there is listed; in a monorepo
 * package only the paths the plan writes are looked at, because the folder also
 * holds the user's files and `node_modules`. `output-writer.plan.ts` does the
 * comparison itself.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import type { OutputLayout } from '../layout/layout.types'
import type { ManifestDocument } from '../manifest/manifest.types'
import { failedAt } from './output-writer.delete'
import { listFiles } from './output-writer.disk'
import { hashFilesOnDisk } from './output-writer.hashes'
import { diffTarget, isSafeRelativePath } from './output-writer.plan'
import type {
  OutputWriterDeps,
  PackagePlans,
  PlacedPlan,
} from './output-writer.types'

/**
 * List the files on disk a plan has to respect.
 * @param deps - Platform services.
 * @param directory - Absolute folder the plan's paths start from.
 * @param shown - That folder as shown in failures.
 * @param plan - Plan with safe paths.
 * @param layout - Layout of the run.
 * @returns Every file of the target folder in the default layout; only the planned paths that exist in the monorepo layout.
 */
const filesInTheWay = (
  deps: OutputWriterDeps,
  directory: string,
  shown: string,
  plan: PlacedPlan,
  layout: OutputLayout,
) =>
  layout.kind === 'separate'
    ? listFiles(deps, directory, shown)
    : Effect.filter(
        plan.files.map((file) => file.path),
        (file) =>
          deps.fs
            .exists(deps.path.join(directory, ...file.split('/')))
            .pipe(Effect.mapError(failedAt(deps.path.join(shown, file)))),
        { concurrency: 8 },
      )

/**
 * Compare one plan with the previous manifest and the disk.
 * @param deps - Platform services.
 * @param group - Folder the plan goes to.
 * @param directory - The same folder, absolute.
 * @param plan - Plan to compare.
 * @param previous - Previous manifest, if any.
 * @param layout - Layout of the run.
 * @returns The diff; an unsafe plan path is a defect.
 */
export const diffPlan = Effect.fn('OutputWriter.diffPlan')(function* (
  deps: OutputWriterDeps,
  group: PackagePlans,
  directory: string,
  plan: PlacedPlan,
  previous: Option.Option<ManifestDocument>,
  layout: OutputLayout,
) {
  const unsafe = plan.files.find((file) => !isSafeRelativePath(file.path))
  if (unsafe)
    return yield* Effect.die(
      new Error(`Target ${plan.target} planned an unsafe path: ${unsafe.path}`),
    )
  const folder = deps.path.join(directory, plan.folder)
  const shown = deps.path.join(group.root, plan.folder)
  const onDisk = yield* filesInTheWay(deps, folder, shown, plan, layout)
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
  const hashes = yield* hashFilesOnDisk(deps, folder, shown, toHash)
  return diffTarget(plan, record, onDisk, hashes)
})
