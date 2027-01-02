/**
 * Finds each target's files for the preview. In the default layout that is
 * `<out>/<target>`. In the monorepo layout the manifest's paths start at the
 * SDK package and the MCP server has a folder and a manifest of its own;
 * `withPackages` joins the two manifests and makes every path relative to its
 * target's folder again, so the rest of the preview knows one shape.
 */
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { placeTarget, separateLayout } from '../layout/layout'
import type { OutputLayout } from '../layout/layout.types'
import { manifestFileName, readManifest } from '../manifest/manifest'
import type { ManifestDocument } from '../manifest/manifest.types'
import type { TargetNameValue } from '../services/config-file.types'
import { WorkingDirectory } from '../services/working-directory'
import { Workspace } from '../services/workspace.service'
import type { PackageManager, WorkspaceDeps } from '../services/workspace.types'
import { projectPath } from './preview.paths'
import type { ComposeInput, PreviewFolder } from './preview.types'

/**
 * Read the layout a manifest was written in.
 * @param manifest - Decoded manifest.
 * @returns The layout; the MCP folder is not part of a manifest.
 */
const layoutOf = (manifest: ManifestDocument): OutputLayout =>
  manifest.layout === 'monorepo'
    ? { kind: 'monorepo', mcpOut: undefined }
    : separateLayout

/**
 * Find the folder a target's file paths are relative to.
 * @param input - Input of the preview.
 * @param target - Target name.
 * @returns The folder, absolute and as pages show it.
 */
export const targetFolder = (
  input: ComposeInput,
  target: TargetNameValue,
): PreviewFolder => {
  if (target === 'mcp' && input.mcpPackage) return input.mcpPackage
  const place = placeTarget(layoutOf(input.manifest), '', target)
  const below = `/${place.folder || place.prefix.replace(/\/$/, '')}`
  return {
    directory: `${input.outDir}${below}`,
    display: `${input.outDisplay}${below}`,
  }
}

/**
 * Make a package manifest's paths relative to each target's folder.
 * @param manifest - Manifest of a package folder.
 * @returns The manifest with the targets' own paths.
 */
const ownPaths = (manifest: ManifestDocument): ManifestDocument => ({
  ...manifest,
  targets: Object.fromEntries(
    Object.entries(manifest.targets).map(([target, record]) => {
      // The manifest's schema allows only target names as keys; `Object.entries` widens them.
      const { prefix } = placeTarget(
        layoutOf(manifest),
        '',
        target as TargetNameValue,
      )
      const files = record.files.map((file) => ({
        ...file,
        path: file.path.startsWith(prefix)
          ? file.path.slice(prefix.length)
          : file.path,
      }))
      return [target, { ...record, files }]
    }),
  ),
})

/**
 * Complete the input of a monorepo package.
 * @param deps - Platform services.
 * @param input - Output folder and its manifest as read.
 * @param mcpOut - MCP package folder as configured, when it belongs to this output.
 * @returns The input with both packages' targets; unchanged in the default layout.
 */
export const withPackages = Effect.fn('preview.withPackages')(function* (
  { fs, path }: Pick<WorkspaceDeps, 'fs' | 'path'>,
  input: ComposeInput,
  mcpOut: string | undefined,
) {
  if (input.manifest.layout === undefined) return input
  const cwd = yield* WorkingDirectory
  const workspace = yield* (yield* Workspace).inspect
  const packageManager = Option.match(workspace, {
    onNone: (): PackageManager => ({ name: 'npm', dependencyRange: '*' }),
    onSome: (info) => info.packageManager,
  })
  const manifest = ownPaths(input.manifest)
  // The folder given to the command can be the MCP package itself.
  if (manifest.targets.mcp || mcpOut === undefined)
    return {
      ...input,
      manifest,
      mcpPackage: {
        directory: input.outDir,
        display: input.outDisplay,
        packageManager,
      },
    } satisfies ComposeInput
  const directory = path.resolve(cwd, mcpOut)
  const mcp = yield* readManifest(
    fs,
    path.join(directory, manifestFileName),
    path.join(mcpOut, manifestFileName),
  )
  const record = Option.getOrUndefined(mcp)?.targets.mcp
  return {
    ...input,
    manifest: record
      ? { ...manifest, targets: { ...manifest.targets, mcp: record } }
      : manifest,
    mcpPackage: {
      directory,
      display: projectPath(path, cwd, directory),
      packageManager,
    },
  } satisfies ComposeInput
})
