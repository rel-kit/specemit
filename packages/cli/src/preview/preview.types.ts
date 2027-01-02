/**
 * Types for the unified preview: the files a site is made of, the inputs it is
 * composed from, and the `PreviewSite` service contract the `preview` command
 * calls. The shape of `preview-data.json` belongs to `@specemit/preview-viewer`.
 */
import type * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import type * as Path from 'effect/Path'
import type { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import type {
  ManifestInvalid,
  OutputWriteFailed,
  PreviewFailed,
  ServeFailed,
  UsageError,
} from '../errors'
import type { ManifestDocument } from '../manifest/manifest.types'
import type { HttpListenerShape } from '../services/http-listener.types'
import type { PackageManager } from '../services/workspace.types'
import type { ReporterShape } from '../services/reporter.types'
import type { SpecSourceShape } from '../services/spec-source.types'
import type { McpTargetShape } from '../targets/mcp.target.types'

/** One file of the site, with its path relative to the site root. */
export type PreviewFile =
  | { readonly path: string; readonly content: string }
  | { readonly path: string; readonly copyFrom: string }

/** A site's files by path, as the server looks them up. */
export type SiteFiles = ReadonlyMap<string, PreviewFile>

/** A failed bind of a `node:net` server, with its system code. */
export type BindError = Error & {
  /** System code, such as `EADDRINUSE`. */
  readonly code?: string
}

/** A folder the preview reads, absolute and as pages show it. */
export type PreviewFolder = {
  /** Absolute folder. */
  readonly directory: string
  /** Folder relative to the project, such as `./packages/petstore`; never absolute. */
  readonly display: string
}

/** The MCP package of the monorepo layout. */
export type McpPackageFolder = PreviewFolder & {
  /** Package manager of the repository. */
  readonly packageManager: PackageManager
}

/** Where the preview reads from. */
export type ComposeInput = {
  /** Absolute output folder holding the manifest. */
  readonly outDir: string
  /** Output folder relative to the project, such as `./specemit`; never absolute. */
  readonly outDisplay: string
  /** The decoded manifest, with paths relative to each target's folder. */
  readonly manifest: ManifestDocument
  /** Where the MCP package is in the monorepo layout; absent in the default one. */
  readonly mcpPackage?: McpPackageFolder
}

/** The composed site. */
export type ComposedSite = {
  /** Absolute output folder it was composed from. */
  readonly outDir: string
  /** Absolute MCP package folder, in the monorepo layout. */
  readonly mcpDir?: string
  /** Labels of the header tabs, in display order. */
  readonly views: ReadonlyArray<string>
  /** Every file: the viewer, its data, and what the views load or offer for download. */
  readonly files: ReadonlyArray<PreviewFile>
}

/** What a `--build` destination holds, compared with the record of an earlier build. */
export type FolderContents = {
  /** Files of the earlier build that are still there, relative with `/` separators. */
  readonly built: ReadonlyArray<string>
  /** One entry Specemit did not build, or `undefined` when there is none. */
  readonly foreign: string | undefined
}

/** Failures composing, serving or building the preview. */
export type PreviewError =
  | UsageError
  | ManifestInvalid
  | PreviewFailed
  | ServeFailed
  | OutputWriteFailed

/** Options of `PreviewSite.serve`. */
export type ServeOptions = {
  /** Port to bind; `0` picks a free one. */
  readonly port: number
  /** Open a browser when the server is ready. */
  readonly open: boolean
  /** Composes the site again; runs whenever a browser loads the page, so edits show on reload. */
  readonly recompose: Effect.Effect<ComposedSite, PreviewError>
  /** Runs once with the address, when the server accepts connections. */
  readonly onReady: (url: string) => Effect.Effect<void>
}

/** Options of `PreviewSite.build`. */
export type BuildOptions = {
  /** Absolute destination folder; it must be new, empty or, with `force`, hold only an earlier build. */
  readonly destination: string
  /** Replace an earlier build. */
  readonly force: boolean
}

/** Composes and runs the preview site; see `PreviewSite`. */
export type PreviewSiteShape = {
  /**
   * Compose the site for a manifest; nothing is written.
   * @param input - Output folder and manifest.
   */
  readonly compose: (
    input: ComposeInput,
  ) => Effect.Effect<ComposedSite, PreviewError>
  /**
   * Serve a site on the loopback interface until interrupted.
   * @param site - Composed site.
   * @param options - Port, browser and callbacks.
   */
  readonly serve: (
    site: ComposedSite,
    options: ServeOptions,
  ) => Effect.Effect<never, PreviewError>
  /**
   * Write a site as static files; never over the project or its output folder.
   * @param site - Composed site.
   * @param options - Destination, and whether an earlier build may be replaced.
   */
  readonly build: (
    site: ComposedSite,
    options: BuildOptions,
  ) => Effect.Effect<void, PreviewError>
}

/** Services the preview captures when its Layer is built. */
export type PreviewDeps = {
  /** Platform file system. */
  readonly fs: FileSystem.FileSystem
  /** Platform path service. */
  readonly path: Path.Path
  /** Starts the command that opens a browser. */
  readonly spawner: ChildProcessSpawner['Service']
  /** Binds the preview port. */
  readonly listener: HttpListenerShape
  /** Shows warnings. */
  readonly reporter: ReporterShape
  /** Loads the normalized document the MCP tools are rebuilt from. */
  readonly specSource: SpecSourceShape
  /** Rebuilds the MCP runtime definition. */
  readonly mcp: McpTargetShape
}
