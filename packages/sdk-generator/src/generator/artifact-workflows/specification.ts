import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import {
  canonicalizeSpecification as canonicalizeOpenApi,
  parseSpecificationInput,
} from '@specemit/sdk-generator-specification'
import { importPostmanDocument } from '@specemit/sdk-generator-postman/generator/artifact-workflows/postman-input'
import { isRecord, workflowError } from './core'
import type { SpecificationInput } from './types'
export * from '@specemit/sdk-generator-specification'

/**
 * Compose Postman ingestion with standards canonicalization at the full product boundary.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
 * @see [Typechecked composition and test-Layer examples](../../../examples/composition.ts)
 */
export const canonicalizeSpecification = Effect.fn('facade.specification')(
  (input: SpecificationInput) =>
    Effect.gen(function* () {
      const imported = yield* Effect.try({
        /**
         * Run the boundary operation so the owning Effect can translate its exception or rejection.
         * @returns The computed result under the existing contract canonicalization contract.
         */
        try: () => {
          const { document } = parseSpecificationInput(input)
          return isRecord(document.info) &&
            typeof document.info.schema === 'string' &&
            Array.isArray(document.item)
            ? importPostmanDocument(document)
            : undefined
        },
        /**
         * Translate the external failure into the owning domain’s typed error while retaining its cause.
         * @param cause - Original failure value retained for typed recovery and diagnostics.
         * @returns The `ArtifactWorkflowError` result.
         */
        catch: (cause) => workflowError(cause, 'parse'),
      })
      return yield* canonicalizeOpenApi(input, imported)
    }),
)

/** Full specification workflow including the optional Postman adapter.
 * @see [Typechecked composition and test-Layer examples](../../../examples/composition.ts)
 */
export class SpecificationService extends Context.Service<SpecificationService>()(
  '@specemit/FacadeSpecificationService',
  { make: Effect.succeed({ canonicalize: canonicalizeSpecification }) },
) {
  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
