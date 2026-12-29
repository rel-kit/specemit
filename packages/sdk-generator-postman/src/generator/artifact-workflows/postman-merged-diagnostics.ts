/**
 * Diagnostics for collection requests that share a method and path and were
 * therefore folded into one OpenAPI operation. Each request after the first
 * of its group is reported at its own collection pointer, as a repeat when
 * it is defined exactly like the request before it and as a conflict
 * otherwise. The message says how many requests the operation combines and
 * which identifier it received, so a reader can find the merged method.
 * `postman-input.ts` calls this once operation identifiers are assigned; the
 * function is pure.
 */
import { record } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type {
  ArtifactDiagnostic,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { MergedOperation } from './postman-merged-requests.types'

/**
 * Report the requests that were folded into another request's operation.
 * @param document - Document after operation identifiers were assigned.
 * @param merged - Groups found by `findMergedOperations`.
 * @returns One warning per request after the first of its group, saying how
 * many requests the operation combines and what it is called.
 */
export const mergedRequestDiagnostics = (
  document: JsonObject,
  merged: readonly MergedOperation[],
): ArtifactDiagnostic[] =>
  merged.flatMap(({ method, path, variants }) => {
    const { operationId } = record(record(record(document.paths)[path])[method])
    const target = `${method.toUpperCase()} ${path}`
    const named =
      typeof operationId === 'string' ? ` as \`${operationId}\`` : ''
    return variants.slice(1).map((variant, index): ArtifactDiagnostic => {
      // `index` counts from the second variant, so `variants[index]` is the one before it.
      const repeated = variants[index]!.signature === variant.signature
      return {
        code: repeated
          ? 'POSTMAN_REPEATED_OPERATION_MERGED'
          : 'POSTMAN_CONFLICTING_REQUESTS_MERGED',
        phase: 'postman-import',
        severity: 'warning',
        message: repeated
          ? `Repeated requests were consolidated as named examples; ${variants.length} requests share ${target}${named}.`
          : `Requests for this operation have conflicting definitions; ${variants.length} requests were merged into ${target}${named}. Review the inferred merged contract.`,
        pointer: variant.pointer,
        inferred: true,
      }
    })
  })
