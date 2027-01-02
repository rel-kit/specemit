/** Types for the MCP server as a workspace package (`mcp-package.ts` and the files beside it). */
import type { McpSdkDomain } from '@specemit/sdk-generator-core/generator/artifact-workflows/sdk.types'
import type { McpPackageOptions } from '@specemit/sdk-generator-shared/generator/artifact-workflows/contracts.types'
import type { ArtifactFile } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/** What the package is made from. */
export interface McpPackageInput {
  /** Package options. */
  readonly options: McpPackageOptions

  /** Files of the standalone project, unformatted. */
  readonly files: readonly ArtifactFile[]

  /** Resources that have tools. */
  readonly domains: readonly McpSdkDomain[]

  /** Files of the SDK package, unformatted, with paths relative to its folder. */
  readonly sdk: readonly ArtifactFile[]
}

/** The planned package. */
export interface McpPackagePlan {
  /** Files of the MCP package. */
  readonly files: readonly ArtifactFile[]

  /** SDK package files the type check needs beside them; not part of the output. */
  readonly companions: readonly ArtifactFile[]
}

/** What the arranged package contains, for its README. */
export interface McpPackageContents {
  /** Resources the package generates itself, as paths without extension under `src/`. */
  readonly resources: readonly string[]

  /** Whether the package has a `.env.example`. */
  readonly hasEnvironment: boolean
}

/** Facts the README states. */
export interface McpReadmeFacts extends McpPackageContents {
  /** Number of tools. */
  readonly tools: number

  /** Command that starts the server over stdio. */
  readonly command: string
}
