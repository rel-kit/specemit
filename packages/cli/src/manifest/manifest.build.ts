/**
 * Building a manifest for a commit: each plan becomes a target record with
 * per-file SHA-256 hashes, the source is described without absolute paths or
 * secrets (a file path is stored relative to the output folder when both are
 * inside the working directory and as a bare file name otherwise, a URL without
 * credentials or query string), and targets not being written keep their
 * previous record.
 */
import * as Option from 'effect/Option'
import type * as Path from 'effect/Path'
import * as Predicate from 'effect/Predicate'
import { sha256 } from '@specemit/sdk-generator-shared/generator/artifact-workflows/hash'
import type { LoadedSpec } from '../services/spec-source.types'
import type { TargetPlan } from '../targets/target.types'
import { cliName, cliVersion } from '../version'
import { currentManifestVersion } from './manifest.schemas'
import type {
  ManifestContext,
  ManifestDocument,
  ManifestSourceRecord,
  ManifestTargetRecord,
  ManifestTargetsRecord,
} from './manifest.types'

/**
 * Read a string field of the specification's `info` object.
 * @param info - The document's `info` value, untrusted.
 * @param key - `title` or `version`.
 * @returns The string, or an empty string when absent.
 */
export const infoField = (
  info: LoadedSpec['canonical']['document'][string],
  key: 'title' | 'version',
): string => {
  if (!Predicate.isObject(info) || !Predicate.hasProperty(info, key)) return ''
  const value = info[key]
  return Predicate.isString(value) ? value : String(value ?? '')
}

/**
 * Record one plan as a manifest target.
 * @param plan - Target plan.
 * @param canonicalSha256 - Hash of its normalized document; only recorded in the monorepo layout.
 * @returns Options and files with hashes, files sorted by path.
 */
const planRecord = (
  plan: TargetPlan,
  canonicalSha256: string | undefined,
): ManifestTargetRecord => ({
  options: plan.options,
  ...(canonicalSha256 === undefined ? {} : { canonicalSha256 }),
  files: plan.files
    .map((file) => ({ path: file.path, sha256: sha256(file.content) }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)),
})

/**
 * Whether a path lies inside a folder (or is the folder).
 * @param path - Platform path service.
 * @param folder - Absolute folder.
 * @param target - Absolute path to test.
 * @returns `true` when `target` does not leave `folder`.
 */
const isInside = (path: Path.Path, folder: string, target: string): boolean => {
  const relative = path.relative(folder, target)
  const leaves = relative === '..' || relative.startsWith(`..${path.sep}`)
  return !leaves && !path.isAbsolute(relative)
}

/**
 * The manifest path of a specification file. Inside the working directory
 * (with the output folder there too) it is relative to the output folder;
 * otherwise only the file name is kept, because any longer path would name
 * folders specific to this machine (such as the home directory).
 * @param path - Platform path service.
 * @param file - Absolute specification path.
 * @param context - Absolute output folder and working directory.
 * @returns A `/`-separated path with no machine-specific folders.
 */
const sourcePath = (
  path: Path.Path,
  file: string,
  context: ManifestContext,
): string => {
  const portable =
    isInside(path, context.cwd, file) &&
    isInside(path, context.cwd, context.outDir)
  if (!portable) return path.basename(file)
  return path.relative(context.outDir, file).split(path.sep).join('/')
}

/**
 * Describe the source without absolute paths or secrets.
 * @param spec - Loaded specification.
 * @param context - Absolute output folder and working directory.
 * @param path - Platform path service.
 * @returns The manifest source block.
 */
const sourceRecord = (
  spec: LoadedSpec,
  context: ManifestContext,
  path: Path.Path,
): ManifestSourceRecord => {
  const hashes = {
    rawSha256: spec.rawSha256,
    canonicalSha256: spec.canonical.canonicalSha256,
  }
  switch (spec.origin.kind) {
    case 'file':
      return {
        kind: 'file',
        path: sourcePath(path, spec.origin.absolutePath, context),
        ...hashes,
      }
    case 'url':
      return { kind: 'url', url: spec.origin.display, ...hashes }
    case 'stdin':
      return { kind: 'stdin', ...hashes }
  }
}

/**
 * Merge the targets being written into the previous manifest.
 * @param previous - Existing manifest, if any.
 * @param spec - Loaded specification.
 * @param plans - Targets being written.
 * @param context - Absolute output folder, working directory and recorded layout.
 * @param path - Platform path service.
 * @returns The new manifest; targets not in `plans` keep their previous record.
 */
export const buildManifest = (
  previous: Option.Option<ManifestDocument>,
  spec: LoadedSpec,
  plans: ReadonlyArray<TargetPlan>,
  context: ManifestContext,
  path: Path.Path,
): ManifestDocument => {
  const info = spec.canonical.document.info
  const hash =
    context.layout === undefined ? undefined : spec.canonical.canonicalSha256
  const targets: ManifestTargetsRecord = Object.assign(
    {},
    Option.match(previous, { onNone: () => ({}), onSome: (m) => m.targets }),
    Object.fromEntries(
      plans.map((plan) => [plan.target, planRecord(plan, hash)]),
    ),
  )
  return {
    manifestVersion: currentManifestVersion,
    cli: { name: cliName, version: cliVersion },
    ...(context.layout === undefined ? {} : { layout: context.layout }),
    source: sourceRecord(spec, context, path),
    api: {
      title: infoField(info, 'title'),
      version: infoField(info, 'version'),
    },
    targets,
  }
}
