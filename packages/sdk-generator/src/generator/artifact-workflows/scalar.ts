/**
 * Product composition of the offline Scalar reference: it pairs the Scalar
 * package's renderer and asset cache with the core TypeScript verifier.
 * `makeScalarLive(platform)` builds those dependencies over a caller-selected
 * platform; `generateScalarReference` keeps its original Bun composition.
 * Asset locations follow the `AssetLocator` in the caller's context.
 */
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import {
  generateScalarReference as generate,
  ScalarAssetsService,
  ScalarGenerationService,
} from '@specemit/sdk-generator-scalar'
import {
  makeVerificationLive,
  VerificationLive,
} from '@specemit/sdk-generator-core/generator/artifact-workflows/verification'
import type { GeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.types'
import type { CanonicalOpenApi } from './types'
export { ScalarAssetsService } from '@specemit/sdk-generator-scalar'

/**
 * Compose offline Scalar generation with its asset cache and a verifier on one platform.
 * @param platform - File-system and process services for the verifier's temporary project and compiler; defaults to Bun.
 * @returns A Layer providing `ScalarGenerationService`; assets resolve through the `AssetLocator` in context when it is built.
 * @see [Typechecked composition and test-Layer examples](../../../examples/composition.ts)
 */
export const makeScalarLive = (platform?: GeneratorPlatform) =>
  ScalarGenerationService.layer.pipe(
    Layer.provide(
      Layer.merge(
        ScalarAssetsService.layer,
        makeVerificationLive(undefined, platform),
      ),
    ),
  )

/**
 * Supply the product compiler and offline assets at the compatibility boundary.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @returns The computed result under the existing offline reference generation contract.
 * @see [Typechecked composition and test-Layer examples](../../../examples/composition.ts)
 */
export const generateScalarReference = (canonical: CanonicalOpenApi) =>
  generate(canonical).pipe(
    Effect.provide(Layer.merge(ScalarAssetsService.layer, VerificationLive)),
  )
