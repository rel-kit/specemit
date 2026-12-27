/**
 * A `GeneratorRuntime` for specs that need `--verify` to find no TypeScript:
 * the real runtime with every verifier replaced by one whose compiler
 * packages cannot be resolved, the exact condition the generator reports as
 * `MCP_TYPECHECK_UNAVAILABLE`. Everything else (templates, platform, SDK
 * generation) is the live runtime, so the spec shows the CLI's own message.
 */
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { makeVerificationLive } from '@specemit/sdk-generator-core/generator/artifact-workflows/verification'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import {
  McpAssetsService,
  McpGenerationService,
} from '@specemit/sdk-generator-mcp'
import {
  ScalarAssetsService,
  ScalarGenerationService,
} from '@specemit/sdk-generator-scalar'
import { GeneratorRuntime } from '../../src/targets/generator-runtime'

/** A verifier Layer whose dependency lookup fails. */
const unresolvable = makeVerificationLive(() => {
  throw new Error('typescript is not installed')
}, NodeGeneratorPlatform)

/** The live generator runtime with a verifier that cannot find TypeScript. */
export const withoutTypescript = Layer.effect(
  GeneratorRuntime,
  Effect.map(GeneratorRuntime.make, (runtime) => ({
    ...runtime,
    verification: unresolvable,
    scalar: () =>
      ScalarGenerationService.layer.pipe(
        Layer.provide(Layer.merge(ScalarAssetsService.layer, unresolvable)),
      ),
    mcp: () =>
      McpGenerationService.layer.pipe(
        Layer.provide(Layer.merge(McpAssetsService.layer, unresolvable)),
      ),
  })),
)
