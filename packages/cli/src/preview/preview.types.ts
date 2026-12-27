/**
 * Types for the unified preview: the views a site offers, the files composed
 * into `.specemit/preview/`, the inputs each generated page is rendered from,
 * and the `PreviewSite` service contract the `preview` command calls.
 */
import type * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import type * as Path from 'effect/Path'
import type {
  McpToolsView,
  PostmanRequestView,
} from '@specemit/sdk-generator-shared/artifact-views'
import type { OutputWriteFailed, PreviewFailed, UsageError } from '../errors'
import type { ManifestDocument } from '../manifest/manifest.types'
import type { SpecSourceShape } from '../services/spec-source.types'
import type { McpTargetShape } from '../targets/mcp.target.types'

/** A header tab of the preview site. */
export type PreviewTab = {
  /** Tab label: Docs, API Reference, SDK, Scalar, MCP, Postman or OpenAPI. */
  readonly label: string
  /** Route the tab scopes, such as `/sdk`. */
  readonly path: string
}

/** One file of the composed site. */
export type PreviewFile =
  | { readonly path: string; readonly content: string }
  | { readonly path: string; readonly copyFrom: string }

/** What the SDK page shows. */
export type SdkPageInput = {
  /** Install path relative to the project, such as `./specemit/sdk`. */
  readonly installPath: string
  /** Package name from the manifest options. */
  readonly packageName: string
  /** Page subtitle, from `viewSubtitle`. */
  readonly subtitle: string
  /** The generated README, if any. */
  readonly readme: string | undefined
  /** Every generated source file, sorted by path. */
  readonly files: ReadonlyArray<{
    readonly path: string
    readonly content: string
  }>
}

/** What the MCP page shows. */
export type McpPageInput = {
  /** Server name from the manifest options. */
  readonly name: string
  /** Page subtitle, from `viewSubtitle`. */
  readonly subtitle: string
  /** Transport from the manifest options. */
  readonly transport: 'stdio' | 'streamable-http' | 'both'
  /** Tools, or none when the canonical document could not be found. */
  readonly tools: McpToolsView | undefined
  /** Variables the generated `.env.example` declares. */
  readonly environment: ReadonlyArray<string>
  /** Project folder relative to the project, such as `./specemit/mcp`. */
  readonly projectPath: string
  /** Project files offered for download, relative to `mcp/`. */
  readonly downloads: ReadonlyArray<string>
}

/** What the Postman / OpenAPI page shows. */
export type PostmanPageInput = {
  /** Collection file name under `postman/`, if the target was generated. */
  readonly collectionFile: string | undefined
  /** Collection name. */
  readonly collectionName: string | undefined
  /** Page subtitle, from `viewSubtitle`. */
  readonly subtitle: string
  /** Requests flattened out of the collection. */
  readonly requests: ReadonlyArray<PostmanRequestView>
  /** OpenAPI files offered for download, relative to the site's downloads. */
  readonly openapiFiles: ReadonlyArray<string>
}

/** Where the preview reads from and writes to. */
export type ComposeInput = {
  /** Absolute output folder holding the manifest. */
  readonly outDir: string
  /** Output folder relative to the project, such as `./specemit`; never absolute. */
  readonly outDisplay: string
  /** The decoded manifest. */
  readonly manifest: ManifestDocument
  /** Absolute preview folder, `<cwd>/.specemit/preview`. */
  readonly root: string
}

/** The composed site. */
export type ComposedSite = {
  /** Absolute preview folder. */
  readonly root: string
  /** Tabs in display order; only targets the manifest lists have one. */
  readonly tabs: ReadonlyArray<PreviewTab>
}

/** Failures composing or running the preview. */
export type PreviewError = UsageError | PreviewFailed | OutputWriteFailed

/** Options of `PreviewSite.serve`. */
export type ServeOptions = {
  /** Port for `blume dev`. */
  readonly port: number
  /** Open a browser when the server is ready. */
  readonly open: boolean
}

/** Composes and runs the preview site; see `PreviewSite`. */
export type PreviewSiteShape = {
  /**
   * Find Blume from the project, installing it first when allowed.
   * @param install - Whether `--install` was passed; otherwise a missing Blume is a usage error naming the install command.
   */
  readonly engine: (install: boolean) => Effect.Effect<string, PreviewError>
  /**
   * Write the site for a manifest into the preview folder; the output folder is only read.
   * @param input - Output folder, manifest and preview folder.
   */
  readonly compose: (
    input: ComposeInput,
  ) => Effect.Effect<ComposedSite, PreviewError>
  /**
   * Run `blume dev` on the composed site until it exits or the scope is interrupted.
   * @param site - Composed site.
   * @param engine - Blume executable from `engine`.
   * @param options - Port and whether to open a browser.
   */
  readonly serve: (
    site: ComposedSite,
    engine: string,
    options: ServeOptions,
  ) => Effect.Effect<void, PreviewError>
  /**
   * Run `blume build` and copy the static site to a folder.
   * @param site - Composed site.
   * @param engine - Blume executable from `engine`.
   * @param destination - Absolute destination folder; it must not hold files unless `force`.
   * @param force - Replace a non-empty destination.
   */
  readonly build: (
    site: ComposedSite,
    engine: string,
    destination: string,
    force: boolean,
  ) => Effect.Effect<void, PreviewError>
}

/** Services the preview captures when its Layer is built. */
export type PreviewDeps = {
  /** Platform file system. */
  readonly fs: FileSystem.FileSystem
  /** Platform path service. */
  readonly path: Path.Path
  /** Loads the normalized document the MCP tools are rebuilt from. */
  readonly specSource: SpecSourceShape
  /** Rebuilds the MCP runtime definition. */
  readonly mcp: McpTargetShape
}
