import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { ConfigurationService } from '@specemit/sdk-generator-config'
import { createClientEffect, GeneratorLive } from '@specemit/sdk-generator-core'
import { SpecificationService } from '@specemit/sdk-generator-specification'
import { PostmanService } from '@specemit/sdk-generator-postman'
import {
  executeMcpOperationEffect,
  McpGenerationService,
  McpLive,
  McpRuntimeService,
} from '@specemit/sdk-generator-mcp'
import {
  ScalarAssetsService,
  ScalarGenerationService,
} from '@specemit/sdk-generator-scalar'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import { VerificationLive } from '@specemit/sdk-generator-core/generator/artifact-workflows/verification'
import type {
  CanonicalOpenApi,
  SpecificationInput,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { UserConfig } from '@specemit/sdk-generator-shared/types/config'

/**
 * Generate clients with live capabilities built once for this invocation.
 * @param options - c12 discovery overrides, callbacks and output selection.
 * @returns A lazy ordered result; the framework runs this Effect and owns cancellation.
 * @remarks At a Promise boundary, call Effect.runPromise(generateSdk(options)); finalizers complete before resolution.
 */
export const generateSdk = (options: UserConfig) =>
  createClientEffect(options).pipe(
    Effect.provide(Layer.merge(ConfigurationService.layer, GeneratorLive)),
  )

/**
 * Acquire a standalone specification domain without Postman or product routing.
 * @param source - Bounded OpenAPI JSON/YAML bytes with an optional filename.
 * @returns A lazy canonical contract or the stable ArtifactWorkflowError failure.
 */

export const canonicalizeOpenApi = (source: SpecificationInput) =>
  Effect.gen(function* () {
    const specification = yield* SpecificationService
    return yield* specification.canonicalize(source)
  }).pipe(Effect.provide(SpecificationService.layer))

/**
 * Export a canonical contract through a separately substitutable Postman domain.
 * @param canonical - Accepted canonical OpenAPI contract.
 * @returns A lazy validated collection with diagnostics and deterministic manifest.
 */

export const exportCollection = (canonical: CanonicalOpenApi) =>
  Effect.gen(function* () {
    const postman = yield* PostmanService
    return yield* postman.export(canonical)
  }).pipe(Effect.provide(PostmanService.layer))

/**
 * Generate an MCP project using the adapter's production compiler dependencies.
 * @param canonical - Accepted canonical OpenAPI contract.
 * @returns A lazy verified project; scoped compiler children terminate before return.
 */

export const generateMcpProject = (canonical: CanonicalOpenApi) =>
  Effect.gen(function* () {
    const mcp = yield* McpGenerationService
    return yield* mcp.generate(canonical)
  }).pipe(Effect.provide(McpLive))

/**
 * Execute an MCP operation with the caller's environment and optional fetch adapter.
 * @param args - Validated definition, operation, arguments, cancellation signal and runtime overrides.
 * @returns A lazy decoded API response, or McpOperationError; response readers finalize on every outcome.
 * @remarks The enclosing framework executes this Effect. Its interruption signal is combined with the supplied signal.
 */
export const executeMcpRequest = (
  ...args: Parameters<typeof executeMcpOperationEffect>
) =>
  Effect.gen(function* () {
    const runtime = yield* McpRuntimeService
    return yield* runtime.execute(...args)
  }).pipe(Effect.provide(McpRuntimeService.layer))

/** Offline rendering depends on a verification port rather than importing core. */
const ScalarLive = ScalarGenerationService.layer.pipe(
  Layer.provide(Layer.merge(ScalarAssetsService.layer, VerificationLive)),
)

/**
 * Render offline reference assets with caller-selected static verification.
 * @param canonical - Accepted canonical OpenAPI contract.
 * @returns A lazy verified reference archive and its included license files.
 */

export const generateOfflineReference = (canonical: CanonicalOpenApi) =>
  Effect.gen(function* () {
    const scalar = yield* ScalarGenerationService
    return yield* scalar.generate(canonical)
  }).pipe(Effect.provide(ScalarLive))

/** Test Layers substitute the identical verifier port without importing compiler processes. */
export const VerificationTest = Layer.succeed(
  VerificationService,
  VerificationService.of({
    /**
     * Verify for sdk generation.
     * @returns A lazy `Effect.Effect<void, never, never>`; execution and interruption belong to the caller's runtime.
     */
    verify: () => Effect.void,
  }),
)
