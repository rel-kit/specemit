/**
 * Public surface of specification canonicalization. `canonicalizeSpecification`
 * runs the synchronous pipeline in `canonical-model.ts` inside one Effect,
 * translates every rejection into an `ArtifactWorkflowError`, decodes the
 * result against the canonical model schema and records the operation as
 * `spec.canonicalize`. `SpecificationService` exposes that operation as a
 * substitutable Layer. The parsing, reference and operation helpers that the
 * facade, the Postman adapter and the CLI import are re-exported from here so
 * their import paths stay the same.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Schema from 'effect/Schema'
import { CanonicalModelSchema } from '@specemit/sdk-generator-shared/canonical.schemas'
import { workflowError } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { SpecificationInput } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { buildCanonicalModel } from './canonical-model'
import type {
  ImportedSpecification,
  SpecificationServiceShape,
} from './specification.types'

export type { SpecificationServiceShape } from './specification.types'
export {
  resolvePointer,
  resolveObject,
} from '@specemit/sdk-generator-shared/specification.utils'
export { operationMethods } from './operation-projection'
export {
  assertSafeDocument,
  parseSpecificationInput,
} from './specification-input'
export { extractOperations } from './specification-operations'
export { assertSafeReferences } from './specification-references'

/**
 * Validate, upgrade and index an uploaded OpenAPI contract while retaining its original source identity.
 * @param input - Uploaded specification text or bytes: OpenAPI 3.0, 3.1 or
 * 3.2, Swagger 2.0, or a Postman Collection v2.
 * @param imported - OpenAPI projection of a Postman collection, supplied by
 * the facade; required when `input` is a collection.
 * @returns A lazy Effect yielding the canonical OpenAPI 3.1 model. It fails
 * with `ArtifactWorkflowError` when the upload cannot be parsed, declares an
 * unsupported version, has an unusable reference, breaks the document
 * skeleton, or exceeds a limit. It requires no services.
 * @remarks Deviations that do not stop generation are returned as `warning`
 * diagnostics on the model, and repairs as `info` diagnostics; neither fails
 * the Effect.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export const canonicalizeSpecification = (
  input: SpecificationInput,
  imported?: ImportedSpecification,
) =>
  Effect.try({
    /**
     * Run the synchronous pipeline, which reports rejections by throwing.
     * @returns The canonical model before schema decoding.
     */
    try: () => buildCanonicalModel(input, imported),
    /**
     * Keep a pipeline rejection as is and wrap any other thrown value.
     * @param error - Value thrown by the pipeline or a third-party library.
     * @returns The typed workflow failure.
     */
    catch: (error) => workflowError(error, 'normalize'),
  }).pipe(
    Effect.flatMap((value) =>
      Schema.decodeUnknownEffect(CanonicalModelSchema)(value).pipe(
        Effect.mapError((cause) => workflowError(cause, 'normalize')),
      ),
    ),
    (program) =>
      observeOperation('spec.canonicalize', program, 'Info', (canonical) => ({
        operations: canonical.operations.length,
        diagnostics: canonical.diagnostics.length,
      })),
  )

/**
 * Substitutable domain capability for contract canonicalization.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class SpecificationService extends Context.Service<
  SpecificationService,
  SpecificationServiceShape
>()('@specemit/SpecificationService') {
  /**
   * Build the live implementation; it holds no state and needs no services.
   * @returns A lazy Effect yielding the service.
   */
  static readonly make = Effect.gen(function* () {
    return SpecificationService.of({ canonicalize: canonicalizeSpecification })
  })

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
