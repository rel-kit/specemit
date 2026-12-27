/**
 * The last `SpecSource` stage: hand the prepared content to the product
 * canonicalization facade (`packages/sdk-generator/src/generator/artifact-
 * workflows/specification.ts`, which also imports Postman collections), map
 * its `ArtifactWorkflowError` to `SpecInvalid` with every diagnostic, and
 * reject a document with no operations as the hosted upload does. The result
 * is the OpenAPI 3.1 `CanonicalOpenApi` every target receives.
 */
import * as Effect from 'effect/Effect'
import { canonicalizeSpecification } from '@specemit/sdk-generator/node/specification'
import type {
  ArtifactDiagnostic,
  CanonicalOpenApi,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { SpecInvalid } from '../errors'
import type { SourceLabel, SpecDiagnostic } from '../errors.types'
import type { PreparedContent } from './spec-source.types'

/**
 * Copy a generator diagnostic into the CLI's printable shape.
 * @param diagnostic - Generator diagnostic.
 * @returns Code, severity, message and pointer only.
 */
export const toSpecDiagnostic = (
  diagnostic: ArtifactDiagnostic,
): SpecDiagnostic => ({
  code: diagnostic.code,
  severity: diagnostic.severity,
  message: diagnostic.message,
  ...(diagnostic.pointer === undefined ? {} : { pointer: diagnostic.pointer }),
})

/**
 * Validate, upgrade to OpenAPI 3.1 and index the prepared content.
 * @param source - Redacted label for failures.
 * @param prepared - Raw or bundled content with a filename hint.
 * @returns The canonical document; `SpecInvalid` (exit 3) when it is not a usable specification.
 */
export const canonicalize = (
  source: SourceLabel,
  prepared: PreparedContent,
): Effect.Effect<CanonicalOpenApi, SpecInvalid> =>
  canonicalizeSpecification(prepared).pipe(
    Effect.mapError(
      (error) =>
        new SpecInvalid({
          source,
          code: error.code,
          detail: error.message,
          diagnostics: error.diagnostics.map(toSpecDiagnostic),
        }),
    ),
    Effect.flatMap((canonical) =>
      canonical.operations.length > 0
        ? Effect.succeed(canonical)
        : Effect.fail(
            new SpecInvalid({
              source,
              code: 'EMPTY_OPERATIONS',
              detail: 'The specification defines no operations.',
              diagnostics: [
                {
                  code: 'EMPTY_OPERATIONS',
                  severity: 'error',
                  message: 'Add at least one operation under paths.',
                  pointer: '/paths',
                },
              ],
            }),
          ),
    ),
  )
