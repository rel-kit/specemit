/**
 * Repairs shared Swagger 2.0 body parameters after the upgrade to OpenAPI 3.1.
 * Swagger lets an operation reference a reusable body parameter
 * (`#/parameters/body`). The upgrader moves that definition to
 * `components.requestBodies` and rewrites the reference, but leaves the
 * reference inside the operation's `parameters` list, where a Request Body
 * Object is not a parameter (Kubernetes does this on 318 operations) and the
 * SDK parser cannot read it. It also gives the shared body the document-level
 * media types only, so the operation's own `consumes` is lost.
 *
 * This module takes such references out of `parameters`, makes them the
 * operation's `requestBody`, and gives that body the media types
 * `swagger-consumes.ts` read from the source. Operations that agree on the
 * media types keep sharing the component; when they disagree, each gets its
 * own inline copy and the component is removed. `canonical-model.ts` runs it
 * for Swagger 2.0 sources only; it mutates the document and never throws.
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
import type {
  RepairNotice,
  RepairTally,
  SharedBodyUse,
  SwaggerConsumes,
} from './specification.types'
import { requestMediaTypes, withMediaTypes } from './swagger-consumes'

/** Prefix of a reference to a reusable Request Body Object. */
const requestBodyPrefix = '#/components/requestBodies/'

/** Finding for references moved out of `parameters`. */
const movedNotice: RepairNotice = {
  code: 'SWAGGER_BODY_PARAMETER_REFERENCE_MOVED',
  severity: 'info',
  message:
    'A shared Swagger 2.0 body parameter was left in `parameters` after the upgrade; it was moved to the operation `requestBody`, which lists the media types of the operation `consumes` (or of the document, or `application/json`).',
}

/** Finding for shared bodies whose users declare different media types. */
const inlinedNotice: RepairNotice = {
  code: 'SWAGGER_BODY_PARAMETER_INLINED',
  severity: 'info',
  message:
    'Operations that share one Swagger 2.0 body parameter declare different `consumes`; the request body was written into each operation with its own media types instead of one shared component.',
}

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
 * Take the body references out of every operation and list who used them.
 * @param document - Upgraded document; `parameters` lists are rewritten.
 * @param consumes - Media types declared by the Swagger source.
 * @returns One record per operation that needs a `requestBody`, in document
 * order. An operation that already has a `requestBody` keeps it and is left out.
 * @remarks
 * A reference on the Path Item applies to each of its operations, as a
 * path-level body parameter did in Swagger 2.0.
 */
const takeSharedBodyUses = (
  document: JsonObject,
  consumes: SwaggerConsumes,
): SharedBodyUse[] => {
  const uses: SharedBodyUse[] = []
  for (const [route, pathItem] of Object.entries(record(document.paths))) {
    if (!isRecord(pathItem)) continue
    const shared = takeBodyReference(pathItem)
    for (const method of operationMethods) {
      const operation = pathItem[method]
      if (!isRecord(operation)) continue
      const body = takeBodyReference(operation) ?? shared
      if (!body || operation.requestBody !== undefined) continue
      uses.push({
        operation,
        pointer: `/paths/${pointerToken(route)}/${method}`,
        name: String(body.$ref).slice(requestBodyPrefix.length),
        mediaTypes: requestMediaTypes(consumes, route, method),
      })
    }
  }
  return uses
}

/**
 * Give the users of one shared request body their `requestBody`.
 * @param bodies - `components.requestBodies` of the document; mutated.
 * @param uses - Operations that reference the body named `uses[0].name`.
 * @param fromBodyParameter - True when the component came from a Swagger
 * `in: body` parameter, whose media types are the operation's `consumes`.
 * @param inlined - Counts the operations that received an inline copy.
 * @returns Nothing.
 * @remarks
 * Operations that agree on the media types keep the reference and the
 * component is rewritten once. Otherwise every operation gets its own copy
 * and the component, which nothing references any more, is deleted. A
 * component built from form parameters keeps the upgrader's content.
 */
const attachSharedBody = (
  bodies: JsonObject,
  uses: readonly SharedBodyUse[],
  fromBodyParameter: boolean,
  inlined: RepairTally,
): void => {
  // `takeSharedBodyUses` groups by body name, so a group has a first use.
  const { name, mediaTypes } = uses[0]!
  const body = bodies[name]
  const reference = `${requestBodyPrefix}${name}`
  const distinct = new Set(uses.map((use) => use.mediaTypes.join('\n')))
  if (!isRecord(body) || !fromBodyParameter || distinct.size === 1) {
    if (isRecord(body) && fromBodyParameter)
      bodies[name] = withMediaTypes(body, mediaTypes)
    for (const use of uses) use.operation.requestBody = { $ref: reference }
    return
  }
  for (const use of uses) {
    use.operation.requestBody = withMediaTypes(body, use.mediaTypes)
    noteRepair(inlined, use.pointer)
  }
  delete bodies[name]
}

/**
 * Move request body references from `parameters` to `requestBody`.
 * @param document - Upgraded document; mutated in place.
 * @param diagnostics - Receives one `info` finding when any operation changed,
 * and a second one when a shared body had to be written into its operations.
 * @param consumes - Media types declared by the Swagger source, read before
 * the upgrade discarded them.
 * @returns Nothing.
 */
export const moveBodyParameterReferences = (
  document: JsonObject,
  diagnostics: ArtifactDiagnostic[],
  consumes: SwaggerConsumes,
): void => {
  const moved = createTally()
  const inlined = createTally()
  const uses = takeSharedBodyUses(document, consumes)
  const bodies = record(record(document.components).requestBodies)
  for (const use of uses) noteRepair(moved, use.pointer)
  for (const name of new Set(uses.map((use) => use.name)))
    attachSharedBody(
      bodies,
      uses.filter((use) => use.name === name),
      consumes.bodyParameters.has(name),
      inlined,
    )
  reportRepair(diagnostics, movedNotice, moved)
  reportRepair(diagnostics, inlinedNotice, inlined)
}
