/** Types for resolving the layout of one run and what it changes in the targets' options. */
import type * as Option from 'effect/Option'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { CommandContext } from '../commands/context.types'
import type { ManifestDocument } from '../manifest/manifest.types'
import type { TargetNameValue } from '../services/config-file.types'
import type { WorkspaceInfo } from '../services/workspace.types'
import type {
  DocsTargetOptions,
  McpTargetOptions,
  ScalarTargetOptions,
  SdkTargetOptions,
} from '../targets'

/** The monorepo layout as one run uses it. */
export type MonorepoRun = {
  readonly kind: 'monorepo'
  /** MCP package folder as configured. */
  readonly mcpOut: string | undefined
  /** Name of the MCP package, as its `package.json` gets it. */
  readonly mcpPackageName: string | undefined
  /** The repository; always present when the run writes the SDK or MCP package. */
  readonly workspace: Option.Option<WorkspaceInfo>
}

/** The layout of one run. */
export type RunLayout = { readonly kind: 'separate' } | MonorepoRun

/** What the targets' options depend on. */
export type LayoutInput = {
  /** Layout from `resolveRunLayout`. */
  readonly layout: RunLayout
  /** Output folder as the user gave it. */
  readonly outDir: string
  /** Targets of the run. */
  readonly targets: ReadonlyArray<TargetNameValue>
  /** Normalized specification. */
  readonly canonical: CanonicalOpenApi
  /** Command context. */
  readonly context: CommandContext
  /** SDK options of the run, or those the configuration gives. */
  readonly sdk: SdkTargetOptions
  /** MCP options of the run, or those the configuration gives. */
  readonly mcp: McpTargetOptions
}

/** Options the layout adds to each target's own; all empty in the default layout. */
export type LayoutOptions = {
  /** For `sdk`. */
  readonly sdk: Partial<
    Pick<SdkTargetOptions, 'packageName' | 'prettierConfig' | 'structure'>
  >
  /** For `docs`. */
  readonly docs: Partial<Pick<DocsTargetOptions, 'packageName'>>
  /** For `scalar`. */
  readonly scalar: Partial<Pick<ScalarTargetOptions, 'projectFiles'>>
  /** For `mcp`. */
  readonly mcp: Partial<Pick<McpTargetOptions, 'package' | 'prettierConfig'>>
}

/** Manifests of the two package folders before a run. */
export type PackageManifests = {
  /** Manifest of the SDK package. */
  readonly sdk: Option.Option<ManifestDocument>
  /** Manifest of the MCP package. */
  readonly mcp: Option.Option<ManifestDocument>
}

/** Names the configuration gives the two packages. */
export type PackageNames = {
  /** SDK package. */
  readonly sdk: string
  /** MCP package; absent when `mcp` is not set up. */
  readonly mcp: string | undefined
}
