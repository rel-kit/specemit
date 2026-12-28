/**
 * Readable operation identifiers for a contract inferred from a Postman
 * collection. Postman requests carry no `operationId`, so without this step
 * every operation is named from its method and path plus a hash
 * (`post_applepay_initiate_1d9e9b12f2ca`). The converter keeps each request's
 * name as the operation `summary`; when that name reads as a title and no
 * other operation in the document would get the same identifier, it becomes
 * the `operationId` (`requestApplePaySession`). Every other operation is left
 * without one and keeps the hashed fallback, so identifiers stay unique and
 * deterministic.
 */
import {
  isRecord,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/** Path Item members that hold an operation. */
const methods = new Set([
  'get',
  'post',
  'put',
  'patch',
  'delete',
  'head',
  'options',
  'trace',
])

/** Longest identifier taken from a request name; longer names read as prose. */
const maxIdentifierLength = 64

/**
 * Turn a Postman request name into a camelCase identifier.
 * @param name - Request name as the collection author wrote it.
 * @returns The identifier, or `undefined` when the name is a URL or a
 * variable, uses letters outside ASCII (which would be dropped and leave a
 * misleading remainder), has no letters, or is too long to be a title.
 */
export const postmanOperationName = (name: string): string | undefined => {
  const title = name.trim()
  if (!title || /:\/\/|\{\{|^\//.test(title)) return undefined
  if (/[^\x20-\x7E]/.test(title)) return undefined
  const words = title.split(/[^a-zA-Z0-9]+/).filter(Boolean)
  const identifier = words
    .map((word, index) =>
      index === 0
        ? word.toLowerCase()
        : `${word[0]!.toUpperCase()}${word.slice(1)}`,
    )
    .join('')
  if (!/^[a-z]/.test(identifier)) return undefined
  return identifier.length > maxIdentifierLength ? undefined : identifier
}

/**
 * List the operations of a document that have no `operationId`.
 * @param document - OpenAPI document inferred from a collection.
 * @returns The operation objects with the identifier their summary gives.
 */
const unnamedOperations = (
  document: JsonObject,
): { operation: JsonObject; identifier: string | undefined }[] =>
  Object.values(record(document.paths)).flatMap((pathItem) =>
    Object.entries(record(pathItem)).flatMap(([method, operation]) =>
      methods.has(method) &&
      isRecord(operation) &&
      typeof operation.operationId !== 'string'
        ? [
            {
              operation,
              identifier:
                typeof operation.summary === 'string'
                  ? postmanOperationName(operation.summary)
                  : undefined,
            },
          ]
        : [],
    ),
  )

/**
 * Give every operation whose request name yields a unique identifier that
 * identifier as its `operationId`. Operations that share an identifier, in
 * any letter case, are all left unnamed so none of them silently takes a name
 * another request also claims.
 * @param document - OpenAPI document inferred from a collection; changed in place.
 * @returns Nothing; the document's operations carry the new identifiers.
 */
export const assignPostmanOperationIds = (document: JsonObject): void => {
  const candidates = unnamedOperations(document)
  const counts = new Map<string, number>()
  for (const { identifier } of candidates) {
    if (identifier === undefined) continue
    const key = identifier.toLowerCase()
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  for (const { operation, identifier } of candidates)
    if (identifier !== undefined && counts.get(identifier.toLowerCase()) === 1)
      operation.operationId = identifier
}
