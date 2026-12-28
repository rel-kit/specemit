/**
 * Repairs shared Swagger 2.0 body parameters after the upgrade to OpenAPI 3.1.
 * Swagger lets an operation reference a reusable body parameter
 * (`#/parameters/body`). The upgrader moves that definition to
 * `components.requestBodies` and rewrites the reference, but leaves the
 * reference inside the operation's `parameters` list, where a Request Body
 * Object is not a parameter (Kubernetes does this on 318 operations) and the
 * SDK parser cannot read it. This module takes such references out of
 * `parameters` and makes them the operation's `requestBody`. `canonical-model.ts`
 * runs it for Swagger 2.0 sources only; it mutates the document and never throws.
 */
import type {
  ArtifactDiagnostic,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import {
  isRecord,
  pointerToken,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { operationMethods } from './operation-projection'
import { createTally, noteRepair, reportRepair } from './repair-report'

/** Prefix of a reference to a reusable Request Body Object. */
const requestBodyPrefix = '#/components/requestBodies/'

/**
 * Tell whether a parameter list entry references a request body.
 * @param entry - Member of a `parameters` array.
 * @returns True for a Reference Object that targets `components.requestBodies`.
 */
const isBodyReference = (entry: JsonObject[string]): entry is JsonObject =>
  isRecord(entry) &&
  typeof entry.$ref === 'string' &&
  entry.$ref.startsWith(requestBodyPrefix)

/**
 * Take request body references out of a `parameters` list.
 * @param owner - Path Item or Operation Object; its `parameters` is rewritten
 * without the references and removed when nothing else is left.
 * @returns The first request body reference found, or `undefined`.
 */
const takeBodyReference = (owner: JsonObject): JsonObject | undefined => {
  if (!Array.isArray(owner.parameters)) return undefined
  const body = owner.parameters.find(isBodyReference)
  if (!body) return undefined
  const rest = owner.parameters.filter((entry) => !isBodyReference(entry))
  if (rest.length > 0) owner.parameters = rest
  else delete owner.parameters
  return body
}

/**
 * Move request body references from `parameters` to `requestBody`.
 * @param document - Upgraded document; mutated in place.
 * @param diagnostics - Receives one `info` finding when any operation changed.
 * @returns Nothing.
 * @remarks
 * A reference on the Path Item applies to each of its operations, as a
 * path-level body parameter did in Swagger 2.0. An operation that already has
 * a `requestBody` keeps it.
 */
export const moveBodyParameterReferences = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[],
): void => {
  const moved = createTally()
  for (const [route, pathItem] of Object.entries(record(document.paths))) {
    if (!isRecord(pathItem)) continue
    const shared = takeBodyReference(pathItem)
    for (const method of operationMethods) {
      const operation = pathItem[method]
      if (!isRecord(operation)) continue
      const body = takeBodyReference(operation) ?? shared
      if (!body) continue
      operation.requestBody ??= { $ref: body.$ref }
      noteRepair(moved, `/paths/${pointerToken(route)}/${method}`)
    }
  }
  reportRepair(
    diagnostics,
    {
      code: 'SWAGGER_BODY_PARAMETER_REFERENCE_MOVED',
      severity: 'info',
      message:
        'A shared Swagger 2.0 body parameter was left in `parameters` after the upgrade; it was moved to the operation `requestBody`.',
    },
    moved,
  )
}
