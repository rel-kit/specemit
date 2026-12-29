/**
 * Harness of the MCP generation specs. `generateFixture` canonicalizes a
 * fixture from `tests/fixtures` the way the product does and runs
 * `McpGenerationService` over Node platform services with a verifier that
 * accepts every file, so a spec exercises selection, tool mapping and the
 * embedded SDK without starting the compiler. `verifyFixture` is the same run
 * with the real `tsc` verifier, for the specs that prove adapted parameters
 * still compile. Both are lazy and own no resources beyond the run.
 */
import { fileURLToPath } from 'node:url'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { makeGeneratorLive } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorRuntime'
import type { McpOptions } from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-options'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import { canonicalizeSpecification } from '@specemit/sdk-generator-specification'
import {
  makeMcpLive,
  McpAssetsService,
  McpGenerationService,
} from '../../src/generator/artifact-workflows/mcp'

/** MCP generation whose verifier accepts every file; Layer construction failures become defects. */
const unverified = McpGenerationService.layer.pipe(
  Layer.provide(
    Layer.mergeAll(
      McpAssetsService.layer,
      Layer.succeed(VerificationService, { verify: () => Effect.void }),
      makeGeneratorLive(NodeGeneratorPlatform),
    ),
  ),
  // A broken generator configuration is a defect of the test setup, not a failure under test.
  Layer.orDie,
)

/**
 * Canonicalize one fixture and generate its MCP project.
 * @param fixture - File name under `tests/fixtures`.
 * @param options - MCP options, such as `strict` or `operationIds`.
 * @returns A lazy run yielding the generator result; fails with `ArtifactWorkflowError`. Needs `McpGenerationService` and `FileSystem`.
 */
const run = Effect.fn('test.mcp.generateFixture')(function* (
  fixture: string,
  options: McpOptions,
) {
  const fs = yield* FileSystem.FileSystem
  const content = yield* fs
    .readFileString(
      fileURLToPath(new URL(`../fixtures/${fixture}`, import.meta.url)),
    )
    .pipe(Effect.orDie)
  const canonical = yield* canonicalizeSpecification({
    content,
    filename: fixture,
  })
  const mcp = yield* McpGenerationService
  return yield* mcp.generate(canonical, options)
})

/**
 * Generate a fixture's MCP project without type-checking it.
 * @param fixture - File name under `tests/fixtures`.
 * @param options - MCP options; defaults to none.
 * @returns A lazy run yielding the generator result; fails with `ArtifactWorkflowError`.
 */
export const generateFixture = (fixture: string, options: McpOptions = {}) =>
  run(fixture, options).pipe(
    Effect.provide(unverified),
    Effect.provide(NodeGeneratorPlatform),
  )

/**
 * Generate a fixture's MCP project and type-check it with the real compiler.
 * @param fixture - File name under `tests/fixtures`.
 * @param options - MCP options; defaults to none.
 * @returns A lazy run yielding the generator result; fails with `ArtifactWorkflowError` when the project does not compile.
 */
export const verifyFixture = (fixture: string, options: McpOptions = {}) =>
  run(fixture, options).pipe(
    Effect.provide(makeMcpLive(NodeGeneratorPlatform).pipe(Layer.orDie)),
    Effect.provide(NodeGeneratorPlatform),
  )

/**
 * Names of the generated tools.
 * @param result - Generator result.
 * @returns Tool names in generation order.
 */
export const toolNames = (result: {
  readonly runtimeDefinition: {
    readonly tools: ReadonlyArray<{ readonly name: string }>
  }
}): ReadonlyArray<string> =>
  result.runtimeDefinition.tools.map((tool) => tool.name)
