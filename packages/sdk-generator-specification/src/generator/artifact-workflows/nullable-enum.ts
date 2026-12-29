/**
 * Repair for OpenAPI 3.0 schemas that combine `nullable: true` with an `enum`
 * that does not list `null` (GitHub `issue.state_reason`, Twilio, Plaid).
 * OpenAPI 3.0 authors use the pair to mean "one of these values, or null".
 * The upgrade to 3.1 turns `nullable` into `type: [T, 'null']` and keeps the
 * `enum` as written, and under JSON Schema 2020-12 that `enum` rejects `null`,
 * so generated types would admit `null` while validators refuse it.
 *
 * `canonical-model.ts` runs this on the repaired source before the upgrade,
 * while `nullable` is still present, and only for versions that predate 3.1.
 * A 3.1 or 3.2 document is left alone: there the author wrote the `type`
 * array and the `enum` directly, and the strict reading stands.
 *
 * The repair is reported once through `repair-report.ts`. It mutates the
 * document it is given and never throws.
 */
import type {
  ArtifactDiagnostic,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { visitContractObjects } from './contract-traversal'
import { createTally, noteRepair, reportRepair } from './repair-report'

/**
 * Tell whether a declared version uses `nullable` instead of a `null` type.
 * @param version - Version string as written in the upload.
 * @returns True for Swagger 2.0 and OpenAPI 3.0.x.
 */
export const usesNullableKeyword = (version: string): boolean =>
  version === '2.0' || version.startsWith('3.0.')

/**
 * Add `null` to the `enum` of every nullable schema that leaves it out.
 * @param document - Working copy of the uploaded contract; mutated in place.
 * @param diagnostics - Receives one `info` finding when any `enum` changed.
 * @returns Nothing. Schemas without `nullable: true`, without an `enum`, or
 * whose `enum` already lists `null` are not touched.
 */
export const admitNullInNullableEnums = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[],
): void => {
  const widened = createTally()
  visitContractObjects(document, (node, pointer) => {
    if (node.nullable !== true || !Array.isArray(node.enum)) return
    if (node.enum.includes(null)) return
    node.enum = [...node.enum, null]
    noteRepair(widened, pointer)
  })
  reportRepair(
    diagnostics,
    {
      code: 'OPENAPI_NULLABLE_ENUM_NULL_ADDED',
      severity: 'info',
      message:
        'A schema with `nullable: true` had an `enum` without `null`; `null` was added so the upgraded schema still accepts it.',
    },
    widened,
  )
}
