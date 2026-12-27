/**
 * Contracts for the `mcp` target: effective options in the CLI's vocabulary
 * and the service shape `specemit mcp`, `mcp serve` and `generate` call.
 */
import type * as Effect from 'effect/Effect'
import type { McpRuntimeDefinition } from '@specemit/sdk-generator-mcp'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { TargetFailed } from '../errors'
import type { McpMethod, McpTransport } from './mcp.schemas'
import type { TargetPlan, TargetRun } from './target.types'

/** Effective MCP options recorded in the manifest. */
export type McpTargetOptions = {
  /** Transport. */
  readonly transport: typeof McpTransport.Type
  /** Project name. */
  readonly name: string
  /** Included tags; empty means all. */
  readonly tags: ReadonlyArray<string>
  /** Excluded tags. */
  readonly excludeTags: ReadonlyArray<string>
  /** Included operation ids; empty means all. */
  readonly operations: ReadonlyArray<string>
  /** Excluded operation ids. */
  readonly excludeOperations: ReadonlyArray<string>
  /** Included methods; empty means all. */
  readonly methods: ReadonlyArray<typeof McpMethod.Type>
  /** Only read operations. */
  readonly readOnly: boolean
  /** Include deprecated operations. */
  readonly includeDeprecated: boolean
  /** API base URL, if overridden. */
  readonly baseUrl?: string | undefined
  /** Add a Dockerfile. */
  readonly dockerfile: boolean
  /** Accept a large selection. */
  readonly allowLarge: boolean
}

/** Plans the `mcp/` folder and builds the definition `mcp serve` serves. */
export type McpTargetShape = {
  /**
   * Generate the MCP project in memory and plan its files.
   * @param canonical - Canonical specification.
   * @param options - Effective options.
   * @param run - Run switches such as `--verify`.
   */
  readonly plan: (
    canonical: CanonicalOpenApi,
    options: McpTargetOptions,
    run: TargetRun,
  ) => Effect.Effect<TargetPlan, TargetFailed>
  /**
   * Build the runtime definition (tools, schemas and operations) without writing anything.
   * @param canonical - Canonical specification.
   * @param options - Effective options; only the selection fields matter.
   */
  readonly definition: (
    canonical: CanonicalOpenApi,
    options: McpTargetOptions,
  ) => Effect.Effect<McpRuntimeDefinition, TargetFailed>
}
