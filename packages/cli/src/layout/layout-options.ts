/**
 * What the monorepo layout changes in the targets' options: the SDK becomes a
 * package that follows the repository's conventions, the documentation imports
 * it by name, Scalar leaves out its project files, and the MCP server depends
 * on the SDK package. The checks that need the specification or the previous
 * manifests run here too, so nothing is generated for a run that must stop.
 */
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Option from 'effect/Option'
import * as Path from 'effect/Path'
import { normalizePackageName } from '@specemit/sdk-generator-core/generator/generate/packageName'
import { manifestFileName, readManifest } from '../manifest/manifest'
import { WorkingDirectory } from '../services/working-directory'
import type { WorkspaceConventions } from '../services/workspace.types'
import { defaultPackageName } from '../targets/sdk.package-name'
import { checkMcpRequirements } from './mcp-requirements'
import { checkPackageNames } from './package-names'
import type {
  LayoutInput,
  LayoutOptions,
  MonorepoRun,
  PackageManifests,
} from './run-layout.types'

/** The default layout changes nothing. */
const noOptions: LayoutOptions = { sdk: {}, docs: {}, scalar: {}, mcp: {} }

/**
 * Read the manifest of a package folder.
 * @param folder - Folder as configured; none when absent.
 * @returns The manifest, if there is one; `ManifestInvalid` when it cannot be read.
 */
export const manifestIn = Effect.fn('layout.manifestIn')(function* (
  folder: string | undefined,
) {
  if (folder === undefined) return Option.none()
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  const cwd = yield* WorkingDirectory
  return yield* readManifest(
    fs,
    path.join(path.resolve(cwd, folder), manifestFileName),
    path.join(folder, manifestFileName),
  )
})

/**
 * Choose the SDK package's name.
 * @param input - The run.
 * @param manifests - Manifests before the run.
 * @returns The name as `package.json` gets it: the configured one, else the one of the previous run, else one from the API title. A changed title therefore renames nothing.
 */
const sdkPackageName = (
  { sdk, canonical }: LayoutInput,
  manifests: PackageManifests,
): string => {
  const recorded = Option.getOrUndefined(manifests.sdk)?.targets.sdk?.options[
    'packageName'
  ]
  const fallback =
    typeof recorded === 'string' ? recorded : defaultPackageName(canonical)
  return (
    normalizePackageName(sdk.packageName ?? '') ||
    normalizePackageName(fallback)
  )
}

/**
 * Turn the repository's conventions into generator options.
 * @param conventions - Conventions; none outside a workspace.
 * @returns The type-check script and TypeScript version that are set.
 */
const conventionOptions = (conventions: WorkspaceConventions | undefined) => ({
  typeCheckScript: Option.getOrUndefined(
    conventions?.typeCheckScript ?? Option.none(),
  ),
  typescriptVersion: Option.getOrUndefined(
    conventions?.typescriptVersion ?? Option.none(),
  ),
})

/**
 * Build the options for the monorepo layout.
 * @param input - The run.
 * @param layout - Its layout.
 * @param manifests - Manifests before the run.
 * @param packageName - Name of the SDK package.
 * @returns Options per target.
 */
const monorepoOptions = (
  { targets, context }: LayoutInput,
  layout: MonorepoRun,
  manifests: PackageManifests,
  packageName: string,
): LayoutOptions => {
  const workspace = Option.getOrUndefined(layout.workspace)
  const conventions = conventionOptions(workspace?.conventions)
  const prettierConfig =
    workspace?.conventions.usesPrettier === true && context.format
  // The `docs` target writes the same pages, so the SDK has them only without it.
  const hasDocs =
    targets.includes('docs') ||
    context.config.targets?.includes('docs') === true ||
    Option.exists(manifests.sdk, (m) => m.targets.docs !== undefined)
  return {
    sdk: {
      packageName,
      prettierConfig,
      structure: { referencePages: !hasDocs, ...conventions },
    },
    docs: { packageName },
    scalar: { projectFiles: false },
    mcp:
      workspace && layout.mcpPackageName
        ? {
            prettierConfig,
            package: {
              name: layout.mcpPackageName,
              sdk: {
                name: packageName,
                dependencyRange: workspace.packageManager.dependencyRange,
              },
              packageManager: workspace.packageManager.name,
              ...conventions,
            },
          }
        : {},
  }
}

/**
 * Check a run against its layout and build the options the layout adds.
 * @param input - The run.
 * @returns Options per target, empty in the default layout; `UsageError` or `ManifestInvalid` (exit 2) when the run must stop.
 */
export const resolveLayoutOptions = Effect.fn('layout.options')(function* (
  input: LayoutInput,
) {
  const { layout, outDir } = input
  if (layout.kind === 'separate') return noOptions
  const manifests: PackageManifests = {
    sdk: yield* manifestIn(outDir),
    mcp: yield* manifestIn(layout.mcpOut),
  }
  const packageName = sdkPackageName(input, manifests)
  yield* checkPackageNames(layout, outDir, manifests, {
    sdk: packageName,
    mcp: layout.mcpPackageName,
  })
  yield* checkMcpRequirements(input, manifests.sdk)
  return monorepoOptions(input, layout, manifests, packageName)
})
