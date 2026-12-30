/**
 * Contract of `GeneratorRuntime`: the generator Layers the targets build their
 * programs over, already bound to the running platform and the relocated
 * assets. A Layer that resolves the real verifier can fail when its compiler
 * packages are missing, so verified variants carry `ArtifactWorkflowError`.
 */
import type * as Config from 'effect/Config'
import type * as Effect from 'effect/Effect'
import type * as Layer from 'effect/Layer'
import type { GeneratorService } from '@specemit/sdk-generator-core'
import type { OutputProcessorService } from '@specemit/sdk-generator-core/generator/effect-core/OutputProcessorService'
import type { McpGenerationService } from '@specemit/sdk-generator-mcp'
import type { ScalarGenerationService } from '@specemit/sdk-generator-scalar'
import type { ArtifactWorkflowError } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { VerificationService } from '@specemit/sdk-generator-shared/verification.service'

/**
 * Failures building a generator Layer: a bad `SPECEMIT_*` setting read through
 * `effect/Config`, or (for verified Layers) missing compiler packages.
 */
export type GeneratorLayerError = Config.ConfigError | ArtifactWorkflowError

/** Generator Layers for one run. */
export type GeneratorRuntimeShape = {
  /**
   * Make the generators' synchronous compiler steps honour the current log level and stream.
   * Those steps start their own fibers, which would otherwise log at Effect's default level
   * (a stray `INFO` line) instead of the CLI's (off unless `--log-level`), and on stdout,
   * where the lines break `--json` output, instead of stderr.
   * Call it inside a command, where `References.MinimumLogLevel` is the effective level.
   */
  readonly alignLogging: Effect.Effect<void>
  /** The SDK generator, which has no verifier of its own. */
  readonly sdk: Layer.Layer<GeneratorService, Config.ConfigError>
  /** Formatter and linter processes the SDK generator runs after writing. */
  readonly formatter: Layer.Layer<OutputProcessorService, Config.ConfigError>
  /** The real TypeScript verifier; fails when `typescript` cannot be resolved. */
  readonly verification: Layer.Layer<VerificationService, ArtifactWorkflowError>
  /**
   * Scalar generation.
   * @param verify - `true` uses the real verifier, `false` a verifier that accepts every file.
   */
  readonly scalar: (
    verify: boolean,
  ) => Layer.Layer<ScalarGenerationService, GeneratorLayerError>
  /**
   * MCP generation (the embedded SDK uses the same platform).
   * @param verify - `true` uses the real verifier, `false` a verifier that accepts every file.
   */
  readonly mcp: (
    verify: boolean,
  ) => Layer.Layer<McpGenerationService, GeneratorLayerError>
}
