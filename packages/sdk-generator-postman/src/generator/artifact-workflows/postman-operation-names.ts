/**
 * Readable operation identifiers for a contract inferred from a Postman
 * collection. Postman requests carry no `operationId`, so without this step
 * every operation is named from its method and path plus a hash
 * (`post_applepay_initiate_1d9e9b12f2ca`). The converter keeps each request's
 * name as the operation `summary`; when that name reads as a title and no
 * other operation in the document would get the same identifier, it becomes
 * the `operationId` (`requestApplePaySession`). An operation that stands for
 * several requests with different names has no single title; it is named
 * from its method and path instead (`postPaymentRequest`). Every other
 * operation is left without an identifier and keeps the hashed fallback, so
 * identifiers stay unique and deterministic.
 */
import {
  isRecord,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { NamedCandidate } from './postman-operation-names.types'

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
 * Join words into a camelCase identifier.
 * @param words - Non-empty runs of ASCII letters and digits.
 * @returns The first word in lower case followed by the others capitalized,
 * so a one-letter word keeps its own capital (`void`, `a`, `transaction`
 * gives `voidATransaction`).
 */
const camelIdentifier = (words: readonly string[]): string =>
  words
    .map((word, index) =>
      index === 0
        ? word.toLowerCase()
        : `${word.charAt(0).toUpperCase()}${word.slice(1)}`,
    )
    .join('')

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
  const identifier = camelIdentifier(
    title.split(/[^a-zA-Z0-9]+/).filter(Boolean),
  )
  if (!/^[a-z]/.test(identifier)) return undefined
  return identifier.length > maxIdentifierLength ? undefined : identifier
}

/**
 * Name an operation from its method and path.
 * @param method - HTTP method in any letter case.
 * @param path - OpenAPI path template, such as `/payments/{id}/refund`.
 * @returns The identifier (`postPaymentsByIdRefund`), with each path
 * parameter read as `By<Name>` like the SDK's own path-based names, or
 * `undefined` when it would be too long.
 */
export const postmanPathOperationName = (
  method: string,
  path: string,
): string | undefined => {
  const words = `${method} ${path.replace(/\{([^{}]*)\}/g, 'by $1')}`
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
  const identifier = camelIdentifier(words)
  return identifier.length > maxIdentifierLength ? undefined : identifier
}

/**
 * List the operations of a document that have no `operationId`.
 * @param document - OpenAPI document inferred from a collection.
 * @param pathNamed - Operations that stand for requests with different
 * names; their identifier comes from method and path, not from the summary.
 * @returns The operation objects with the identifier proposed for each.
 */
const unnamedOperations = (
  document: JsonObject,
  pathNamed: ReadonlySet<JsonObject>,
): NamedCandidate[] =>
  Object.entries(record(document.paths)).flatMap(([path, pathItem]) =>
    Object.entries(record(pathItem)).flatMap(([method, operation]) => {
      if (
        !methods.has(method) ||
        !isRecord(operation) ||
        typeof operation.operationId === 'string'
      )
        return []
      if (pathNamed.has(operation))
        return [
          { operation, identifier: postmanPathOperationName(method, path) },
        ]
      const { summary } = operation
      return [
        {
          operation,
          identifier:
            typeof summary === 'string'
              ? postmanOperationName(summary)
              : undefined,
        },
      ]
    }),
  )

/**
 * Give every operation whose proposed identifier is unique that identifier
 * as its `operationId`. Operations that share an identifier, in any letter
 * case, are all left unnamed so none of them silently takes a name another
 * request also claims.
 * @param document - OpenAPI document inferred from a collection; changed in place.
 * @param pathNamed - Operations to name from method and path because the
 * requests merged into them have different names.
 * @returns Nothing; the document's operations carry the new identifiers.
 */
export const assignPostmanOperationIds = (
  document: JsonObject,
  pathNamed: ReadonlySet<JsonObject> = new Set(),
): void => {
  const candidates = unnamedOperations(document, pathNamed)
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
