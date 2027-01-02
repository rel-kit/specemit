/**
 * The `mcp` target behind `specemit mcp` and `mcp serve`. Both call
 * `McpGenerationService.generate`: `plan` plans the generated project from its
 * `files` (never the zip), `definition` returns the `runtimeDefinition` the
 * HTTP server serves, and `served` adds the warnings about it. `mcp.options.ts`
 * maps the CLI's option names to the generator's. Operations the generator
 * skipped are reported through `mcp.report.ts`. Without `--verify` the
 * generated project is not type-checked. Failures become `TargetFailed`
 * (exit 1).
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import {
  McpGenerationService,
  type McpRuntimeDefinition,
} from '@specemit/sdk-generator-mcp'
import {
  ArchivePolicy,
  omittedArchive,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/archive-policy'
import type { McpOptions } from '@specemit/sdk-generator-shared/generator/artifact-workflows/contracts'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { GeneratorRuntime } from './generator-runtime'
import type { GeneratorRuntimeShape } from './generator-runtime.types'
import { projectName } from './mcp.name'
import { toGeneratorOptions } from './mcp.options'
import { explainSelection, mcpReport } from './mcp.report'
import { recordedGroupBy } from './sdk.group-by'
import { withPrettierConfig } from './prettier-config'
import type { McpTargetOptions, McpTargetShape } from './mcp.target.types'
import { workflowFailed } from './target.failure'
import type { TargetPlan, TargetRun } from './target.types'
export type * from './mcp.target.types'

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
    // The project is written to a folder, so no zip is built or size-limited.
    Effect.provideService(ArchivePolicy, omittedArchive),
    Effect.mapError((error) => explainSelection(workflowFailed('mcp')(error))),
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
    const name = projectName(canonical, options)
    const result = yield* generate(
      runtime,
      canonical,
      toGeneratorOptions(options, options.dockerfile, name),
      run.verify,
    )
    const tools = result.runtimeDefinition.tools.length
    const report = mcpReport({ ...result, tools })
    const files = withPrettierConfig(
      result.files,
      options.package !== undefined && options.prettierConfig === true,
    )
    return {
      target: 'mcp',
      options: {
        transport: options.transport,
        name,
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
        strict: options.strict,
        ...recordedGroupBy(options.groupBy),
      },
      files,
      summary: { tools, files: files.length, skipped: report.skipped },
      ...(report.diagnostics.length > 0
        ? { diagnostics: report.diagnostics }
        : {}),
      ...(report.notices.length > 0 ? { notices: report.notices } : {}),
    } satisfies TargetPlan
  },
  (effect) => observeOperation('McpTarget.plan', effect, 'Debug'),
)

/**
 * Build the definition `mcp serve` serves, with the warnings about it.
 * @param runtime - Generator Layers for this run.
 * @param canonical - Canonical specification.
 * @param options - Effective MCP options; the selection decides the tools.
 * @returns The runtime definition and notices; `TargetFailed` when the selection is invalid or too large.
 */
const served = Effect.fn('McpTarget.served')(
  function* (
    runtime: GeneratorRuntimeShape,
    canonical: CanonicalOpenApi,
    options: McpTargetOptions,
  ) {
    const result = yield* generate(
      runtime,
      canonical,
      toGeneratorOptions(options, false, projectName(canonical, options)),
      false,
    )
    const definition: McpRuntimeDefinition = result.runtimeDefinition
    const tools = definition.tools.length
    return { definition, notices: mcpReport({ ...result, tools }).notices }
  },
  (effect) => observeOperation('McpTarget.served', effect, 'Debug'),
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
          Effect.map(
            served(runtime, canonical, options),
            (result) => result.definition,
          ),
        served: (canonical, options) => served(runtime, canonical, options),
      } satisfies McpTargetShape
    }),
  },
) {
  /** Live Layer; needs `GeneratorRuntime`, which `session.ts` provides once per run. */
  static readonly layer = Layer.effect(this, this.make)
}
