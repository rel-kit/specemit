/**
 * The `mcp` target behind `specemit mcp` and `mcp serve`. Both call
 * `McpGenerationService.generate`: `plan` plans the generated project from its
 * `files` (never the zip), `definition` returns the `runtimeDefinition` the
 * HTTP server serves. This file maps the CLI's option names (`mcp.schemas.ts`)
 * to the generator's, including `--allow-large` as
 * `acknowledgeLargeSelection`. Without `--verify` the generated project is not
 * type-checked. Failures become `TargetFailed` (exit 1).
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import {
  McpGenerationService,
  type McpRuntimeDefinition,
} from '@specemit/sdk-generator-mcp'
import type { McpOptions } from '@specemit/sdk-generator-shared/generator/artifact-workflows/contracts'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { GeneratorRuntime } from './generator-runtime'
import type { GeneratorRuntimeShape } from './generator-runtime.types'
import type { McpTargetOptions, McpTargetShape } from './mcp.target.types'
import { workflowFailed } from './target.failure'
import type { TargetPlan, TargetRun } from './target.types'
export type * from './mcp.target.types'

/**
 * Add a key only when its list is not empty, so unselected filters stay unset.
 * @param key - Generator option name.
 * @param values - CLI list.
 * @returns A one-key object or an empty one.
 */
const listed = (key: string, values: ReadonlyArray<string>) =>
  values.length > 0 ? { [key]: [...values] } : {}

/**
 * Map CLI option names to the generator's.
 * @param options - Effective MCP options.
 * @param dockerfile - Whether to add the Dockerfile.
 * @returns The generator's MCP options.
 */
const toGeneratorOptions = (
  options: McpTargetOptions,
  dockerfile: boolean,
): McpOptions => ({
  transport: options.transport,
  name: options.name,
  ...listed('tags', options.tags),
  ...listed('excludeTags', options.excludeTags),
  ...listed('operationIds', options.operations),
  ...listed('excludeOperationIds', options.excludeOperations),
  ...listed('methods', options.methods),
  includeDeprecated: options.includeDeprecated,
  readOnly: options.readOnly,
  acknowledgeLargeSelection: options.allowLarge,
  includeDockerfile: dockerfile,
  ...(options.baseUrl === undefined ? {} : { baseUrl: options.baseUrl }),
})

/**
 * Run the MCP generator over the run's Layers.
 * @param runtime - Generator Layers for this run.
 * @param canonical - Canonical specification.
 * @param options - Generator options.
 * @param verify - Whether to use the real verifier.
 * @returns The generator result; `TargetFailed` on failure.
 */
const generate = Effect.fn('McpTarget.generate')(function* (
  runtime: GeneratorRuntimeShape,
  canonical: CanonicalOpenApi,
  options: McpOptions,
  verify: boolean,
) {
  yield* runtime.alignLogging
  return yield* Effect.gen(function* () {
    const mcp = yield* McpGenerationService
    return yield* mcp.generate(canonical, options)
  }).pipe(
    Effect.provide(runtime.mcp(verify)),
    Effect.mapError(workflowFailed('mcp')),
  )
})

/**
 * Plan the MCP project folder.
 * @param runtime - Generator Layers for this run.
 * @param canonical - Canonical specification shared by every target.
 * @param options - Effective MCP options.
 * @param run - Run switches; `verify` type-checks the project.
 * @returns The plan; `TargetFailed` when generation or verification fails.
 */
const plan = Effect.fn('McpTarget.plan')(
  function* (
    runtime: GeneratorRuntimeShape,
    canonical: CanonicalOpenApi,
    options: McpTargetOptions,
    run: TargetRun,
  ) {
    const result = yield* generate(
      runtime,
      canonical,
      toGeneratorOptions(options, options.dockerfile),
      run.verify,
    )
    return {
      target: 'mcp',
      options: {
        transport: options.transport,
        name: options.name,
        tags: [...options.tags],
        excludeTags: [...options.excludeTags],
        operations: [...options.operations],
        excludeOperations: [...options.excludeOperations],
        methods: [...options.methods],
        readOnly: options.readOnly,
        includeDeprecated: options.includeDeprecated,
        baseUrl: options.baseUrl ?? null,
        dockerfile: options.dockerfile,
        allowLarge: options.allowLarge,
      },
      files: result.files,
      summary: {
        tools: result.runtimeDefinition.tools.length,
        files: result.files.length,
      },
    } satisfies TargetPlan
  },
  (effect) => observeOperation('McpTarget.plan', effect, 'Debug'),
)

/**
 * Build the definition `mcp serve` serves.
 * @param runtime - Generator Layers for this run.
 * @param canonical - Canonical specification.
 * @param options - Effective MCP options; the selection decides the tools.
 * @returns The runtime definition; `TargetFailed` when the selection is invalid or too large.
 */
const definition = Effect.fn('McpTarget.definition')(
  function* (
    runtime: GeneratorRuntimeShape,
    canonical: CanonicalOpenApi,
    options: McpTargetOptions,
  ) {
    const result = yield* generate(
      runtime,
      canonical,
      toGeneratorOptions(options, false),
      false,
    )
    return result.runtimeDefinition satisfies McpRuntimeDefinition
  },
  (effect) => observeOperation('McpTarget.definition', effect, 'Debug'),
)

/** Plans the MCP project and serves its tools; see `McpTargetShape`. */
export class McpTarget extends Context.Service<McpTarget, McpTargetShape>()(
  'specemit/cli/targets/McpTarget',
  {
    make: Effect.gen(function* () {
      const runtime = yield* GeneratorRuntime
      return {
        plan: (canonical, options, run) =>
          plan(runtime, canonical, options, run),
        definition: (canonical, options) =>
          definition(runtime, canonical, options),
      } satisfies McpTargetShape
    }),
  },
) {
  /** Live Layer; needs `GeneratorRuntime`, which `session.ts` provides once per run. */
  static readonly layer = Layer.effect(this, this.make)
}
