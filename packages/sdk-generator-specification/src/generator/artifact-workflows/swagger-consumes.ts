/**
 * Reads the request media types a Swagger 2.0 document declares, before the
 * upgrade to OpenAPI 3.1 discards them. Swagger names them in `consumes`, on
 * the operation or on the document, and they apply to the operation's body
 * parameter. The upgrader copies them onto an inline body, but a shared body
 * parameter (`#/parameters/body`) becomes one `components.requestBodies` entry
 * that carries only the document-level types, so every Kubernetes PATCH lost
 * its five patch media types.
 *
 * `canonical-model.ts` calls `readSwaggerConsumes` on the source document and
 * hands the result to `swagger-body-parameters.ts`, which asks
 * `requestMediaTypes` for each operation it repairs and writes the answer with
 * `withMediaTypes`. Every function is pure and synchronous and never throws.
 */
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import {
  isRecord,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { operationMethods } from './operation-projection'
import type { ContractValue, SwaggerConsumes } from './specification.types'

/** Media type of a body when neither the operation nor the document names one. */
const defaultMediaType = 'application/json'

/**
 * Keep the usable members of a `consumes` list.
 * @param value - A `consumes` value as written in the source.
 * @returns Its non-empty strings without duplicates, in declared order.
 */
const mediaTypeList = (value: ContractValue): string[] =>
  Array.isArray(value)
    ? [
        ...new Set(
          value.filter(
            (item): item is string => typeof item === 'string' && item !== '',
          ),
        ),
      ]
    : []

/**
 * Build the lookup key of one operation.
 * @param route - Path template as written under `paths`.
 * @param method - Lower-case HTTP method.
 * @returns A key unique to that operation; a path never contains a space.
 */
const operationKey = (route: string, method: string): string =>
  `${method} ${route}`

/**
 * Collect the `consumes` declarations of a Swagger 2.0 document.
 * @param source - Swagger 2.0 document before the upgrade; it is not modified.
 * @returns The names of the shared body parameters, the media types each
 * operation declares itself, and the document-level media types.
 */
export const readSwaggerConsumes = (source: JsonObject): SwaggerConsumes => {
  const byOperation = new Map<string, readonly string[]>()
  for (const [route, pathItem] of Object.entries(record(source.paths)))
    for (const method of operationMethods) {
      const mediaTypes = mediaTypeList(
        record(record(pathItem)[method]).consumes,
      )
      if (mediaTypes.length > 0)
        byOperation.set(operationKey(route, method), mediaTypes)
    }
  const bodyParameters = Object.entries(record(source.parameters))
    .filter(([, parameter]) => isRecord(parameter) && parameter.in === 'body')
    .map(([name]) => name)
  return {
    bodyParameters: new Set(bodyParameters),
    byOperation,
    document: mediaTypeList(source.consumes),
  }
}

/**
 * Remove every `consumes` list that names no media type.
 * @param source - Swagger 2.0 working copy about to be upgraded; mutated.
 * @returns Nothing.
 * @remarks
 * Given `consumes: []` the upgrader writes a request body with an empty
 * `content`, which drops the body schema. Without the key it falls back to
 * `application/json` and keeps the schema, which is what an empty list means:
 * nothing was declared.
 */
export const dropEmptyConsumes = (source: JsonObject): void => {
  if (mediaTypeList(source.consumes).length === 0) delete source.consumes
  for (const pathItem of Object.values(record(source.paths)))
    for (const method of operationMethods) {
      const operation = record(pathItem)[method]
      if (isRecord(operation) && mediaTypeList(operation.consumes).length === 0)
        delete operation.consumes
    }
}

/**
 * Keep the media types that name a type to send.
 * @param mediaTypes - A `consumes` list.
 * @returns The list without media ranges, which contain a `*` wildcard.
 */
const concrete = (mediaTypes: readonly string[]): readonly string[] =>
  mediaTypes.filter((mediaType) => !mediaType.includes('*'))

/**
 * Choose the media types of one operation's request body.
 * @param consumes - Declarations read from the source document.
 * @param route - Path template of the operation.
 * @param method - Lower-case HTTP method of the operation.
 * @returns The operation's own `consumes` when it names a concrete type,
 * else the document's when that does, else `application/json`; never empty.
 * @remarks
 * A list that holds only wildcards (every Kubernetes DELETE consumes the
 * any-type range) names no type a client could send, and the SDK and MCP
 * targets cannot serialize a body for one. Such a list counts as undeclared
 * and the next level applies. A list that mixes concrete types and wildcards
 * is returned as written.
 */
export const requestMediaTypes = (
  consumes: SwaggerConsumes,
  route: string,
  method: string,
): readonly string[] => {
  const own = consumes.byOperation.get(operationKey(route, method)) ?? []
  if (concrete(own).length > 0) return own
  return concrete(consumes.document).length > 0
    ? consumes.document
    : [defaultMediaType]
}

/**
 * Copy a Request Body Object with a new set of media types.
 * @param body - Request Body Object the upgrader built from a body parameter.
 * @param mediaTypes - Media types the copy must list, in order.
 * @returns A deep copy whose `content` has one entry per media type, each
 * holding the schema of the original's first entry. A body without content is
 * copied unchanged.
 */
export const withMediaTypes = (
  body: JsonObject,
  mediaTypes: readonly string[],
): JsonObject => {
  const copy = structuredClone(body)
  const [media] = Object.values(record(copy.content))
  if (!isRecord(media)) return copy
  copy.content = Object.fromEntries(
    mediaTypes.map((mediaType) => [mediaType, structuredClone(media)]),
  )
  return copy
}
