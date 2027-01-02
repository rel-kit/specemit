/**
 * Keeps the user's entries when a commit writes the `package.json` of a
 * monorepo package. The plan's file is replaced by the user's file with the
 * missing entries added, and the previous manifest's hash for it by the hash on
 * disk, so the diff reports a change only when something is added. A
 * `package.json` the manifest does not list is left for the ownership check.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { sha256 } from '@specemit/sdk-generator-shared/generator/artifact-workflows/hash'
import { UsageError } from '../errors'
import type { SpecDiagnostic } from '../errors.types'
import type {
  ManifestDocument,
  ManifestTargetRecord,
} from '../manifest/manifest.types'
import { failedAt } from './output-writer.delete'
import type {
  OutputWriterDeps,
  PackagePlans,
  PlacedPlan,
  PreviousState,
} from './output-writer.types'
import { mergePackageJson } from './package-json.merge'
import type { PackageJsonMerge } from './package-json.merge.types'

/** File whose entries are kept. */
const packageJson = 'package.json'

/**
 * Describe a merge to the user.
 * @param file - File as shown.
 * @param merge - The merged file.
 * @returns A warning per entry that stays different and a note when an install is needed.
 */
const mergeDiagnostics = (
  file: string,
  merge: PackageJsonMerge,
): ReadonlyArray<SpecDiagnostic> => [
  ...merge.differences.map(({ key, current, needed }) => ({
    code: 'PACKAGE_JSON_DIFFERS',
    severity: 'warning' as const,
    message: `${file} keeps ${key} at ${JSON.stringify(current)}; the generated package uses ${JSON.stringify(needed)}.`,
  })),
  ...(merge.addsDependency
    ? [
        {
          code: 'INSTALL_NEEDED',
          severity: 'warning' as const,
          message: `A dependency was added to ${file}. Install the workspace's dependencies again.`,
        },
      ]
    : []),
]

/**
 * Replace a recorded hash.
 * @param record - Target record of the previous manifest.
 * @param hash - Hash of `package.json` on disk.
 * @returns The record as if the file had been generated the way it is now.
 */
const withHash = (
  record: ManifestTargetRecord,
  hash: string,
): ManifestTargetRecord => ({
  ...record,
  files: record.files.map((file) =>
    file.path === packageJson ? { ...file, sha256: hash } : file,
  ),
})

/**
 * Replace the planned `package.json`.
 * @param plan - Plan that writes it.
 * @param content - New text.
 * @returns The plan with that text.
 */
const withPackageJson = (plan: PlacedPlan, content: string): PlacedPlan => ({
  ...plan,
  files: plan.files.map((file) =>
    file.path === packageJson ? { ...file, content } : file,
  ),
})

/**
 * Keep the user's entries of a package's `package.json`.
 * @param deps - Platform services.
 * @param group - Package folder and the plans that go there.
 * @param directory - The same folder, absolute.
 * @param previous - Previous manifest, if any.
 * @returns The plans and manifest to compare; unchanged when no plan writes the file, the manifest does not list it or it is missing.
 */
export const keepPackageEntries = Effect.fn('OutputWriter.keepPackageEntries')(
  function* (
    deps: OutputWriterDeps,
    group: PackagePlans,
    directory: string,
    previous: Option.Option<ManifestDocument>,
  ) {
    const unchanged: PreviousState = {
      manifest: previous,
      plans: group.plans,
      diagnostics: [],
    }
    const owner = group.plans.find(
      (plan) =>
        plan.folder === '' && plan.files.some((f) => f.path === packageJson),
    )
    const generated = owner?.files.find((file) => file.path === packageJson)
    if (!owner || !generated || Option.isNone(previous)) return unchanged
    const record = previous.value.targets[owner.target]
    if (!record?.files.some((file) => file.path === packageJson))
      return unchanged
    const file = deps.path.join(directory, packageJson)
    const shown = deps.path.join(group.root, packageJson)
    if (!(yield* deps.fs.exists(file).pipe(Effect.mapError(failedAt(shown)))))
      return unchanged
    const text = yield* deps.fs
      .readFileString(file)
      .pipe(Effect.mapError(failedAt(shown)))
    const merged = mergePackageJson(text, String(generated.content))
    if (Option.isNone(merged))
      return yield* new UsageError({
        detail: `${shown} is not a JSON object. Fix it, or delete it to have it generated again.`,
      })
    const merge = merged.value
    const plan = withPackageJson(owner, merge.text)
    return {
      manifest: Option.some({
        ...previous.value,
        targets: {
          ...previous.value.targets,
          [owner.target]: withHash(record, sha256(text)),
        },
      }),
      plans: group.plans.map((p) => (p === owner ? plan : p)),
      diagnostics: mergeDiagnostics(shown, merge),
    } satisfies PreviousState
  },
)
