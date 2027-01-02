/** Types for `workspace.ts`, which puts a generated MCP package and its SDK on disk. */
import type { ArtifactFile } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { McpPackageOptions } from '@specemit/sdk-generator-shared/generator/artifact-workflows/contracts.types'

/** Package manager of the repository a spec generates for. */
export type PackageManager = McpPackageOptions['packageManager']

/** Generated packages in memory. */
export interface GeneratedPackages {
  /** Files of the SDK package. */
  readonly sdk: readonly ArtifactFile[]

  /** Files of the MCP package. */
  readonly mcp: readonly ArtifactFile[]

  /** Files of the standalone MCP project for the same contract. */
  readonly standalone: readonly ArtifactFile[]
}

/** Folders of the packages on disk. */
export interface Workspace {
  /** Folder that holds all of them. */
  readonly root: string

  /** Folder of the MCP package. */
  readonly mcp: string

  /** Folder of the standalone MCP project. */
  readonly standalone: string
}

/** One HTTP request a local API received. */
export interface ReceivedRequest {
  /** HTTP method. */
  readonly method: string

  /** Path with the query string. */
  readonly url: string

  /** Value of the contract's credential header, if sent. */
  readonly credential: string | undefined

  /** Body text, with a multipart boundary replaced by a fixed word. */
  readonly body: string
}

/** A running local API. */
export interface LocalApi {
  /** Base URL. */
  readonly url: string

  /** Requests so far, in order; a spec may clear it. */
  readonly received: ReceivedRequest[]

  /**
   * Stops the server.
   * @returns Nothing.
   */
  readonly stop: () => void
}

/** One tool call. */
export interface ToolCall {
  /** Tool name. */
  readonly name: string

  /** Tool input. */
  readonly arguments: Readonly<Record<string, object | number | string>>
}
