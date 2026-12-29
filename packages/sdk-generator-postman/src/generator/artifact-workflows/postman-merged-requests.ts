/**
 * Repairs operations that stand for several collection requests. Postman
 * identifies a request by its name, OpenAPI by method and path, so requests
 * that share both (PayTabs posts sale, auth, capture, refund and void to
 * `/payment/request`) become one operation. The converter gave that operation
 * the name of one variant, a bare `{ type: object }` body and only some of
 * the examples.
 *
 * `findMergedOperations` groups the requests of the prepared (already
 * redacted) collection. `applyMergedRequests` then rewrites each merged
 * operation: when the requests have different names the summary becomes the
 * method and path and the description gains a list of every name; the JSON
 * body schema becomes the union inferred by `postman-body-schema.ts`; and
 * every variant is kept as a named example. `postman-input.ts` sequences the two and then
 * reports the groups through `postman-merged-diagnostics.ts`. Both are
 * synchronous, and only `applyMergedRequests` mutates its input.
 */
import {
  isRecord,
  record,
  stableJson,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { mergeBodySchemas } from './postman-body-schema'
import type {
  BodyValue,
  LocatedRequest,
  MergedOperation,
  RequestVariant,
} from './postman-merged-requests.types'
import type { RequestRoute } from './postman-request-credentials.types'

/**
 * Describe one request as a variant of its operation.
 * @param collection - Prepared collection the request belongs to.
 * @param located - Position and name of the request.
 * @returns The variant with its signature and its raw body: parsed when it is
 * JSON, as text when it only looks like JSON, otherwise absent.
 */
const variantOf = (
  collection: JsonObject,
  located: LocatedRequest,
): RequestVariant => {
  const item = located.indexPath.reduce(
    (node, index) => record((Array.isArray(node.item) ? node.item : [])[index]),
    collection,
  )
  const request = record(item.request)
  const { mode, raw } = record(request.body)
  const signature = stableJson({
    auth: request.auth,
    body: request.body,
    header: request.header,
    query: record(request.url).query,
  })
  const base = { name: located.name, pointer: located.pointer, signature }
  if (mode !== 'raw' || typeof raw !== 'string' || !raw.trim())
    return { ...base, hasJsonBody: false, body: undefined }
  try {
    const body: BodyValue = JSON.parse(raw)
    return { ...base, hasJsonBody: true, body }
  } catch {
    // JSON with unquoted variables does not parse: it is kept as text, for
    // the examples only. Any other text is not a JSON body at all.
    const jsonLike = /^[{[]/.test(raw.trim())
    return { ...base, hasJsonBody: false, body: jsonLike ? raw : undefined }
  }
}

/**
 * Group the requests that were folded into one operation.
 * @param collection - Prepared collection, after redaction.
 * @param requests - Every request of the collection, in order.
 * @param routes - Method and path of each request, by item pointer.
 * @returns One record per method and path that two or more requests share.
 */
export const findMergedOperations = (
  collection: JsonObject,
  requests: readonly LocatedRequest[],
  routes: readonly RequestRoute[],
): MergedOperation[] => {
  const groups = new Map<string, MergedOperation>()
  for (const located of requests) {
    const route = routes.find((item) => item.pointer === located.pointer)
    if (!route) continue
    const key = `${route.method} ${route.path}`
    const variants = [
      ...(groups.get(key)?.variants ?? []),
      variantOf(collection, located),
    ]
    groups.set(key, {
      method: route.method.toLowerCase(),
      path: route.path,
      variants,
      renamed: new Set(variants.map((variant) => variant.name)).size > 1,
    })
  }
  return [...groups.values()].filter((group) => group.variants.length > 1)
}

/**
 * Build the named examples of a merged operation's JSON body.
 * @param variants - Requests folded into the operation.
 * @returns One Example Object per variant that has a JSON-like body, keyed by
 * the request name. An exact duplicate (same name and value) is kept once; a
 * second body under a name already used gets a numbered key.
 */
const namedExamples = (variants: readonly RequestVariant[]): JsonObject => {
  const examples: JsonObject = {}
  const texts = new Map<string, string>()
  for (const variant of variants.filter((item) => item.body !== undefined)) {
    const text = stableJson(variant.body)
    let key = variant.name
    for (let count = 2; key in examples && texts.get(key) !== text; count++)
      key = `${variant.name} (${count})`
    examples[key] = { value: variant.body }
    texts.set(key, text)
  }
  return examples
}

/**
 * Rewrite the JSON request body of a merged operation.
 * @param operation - Operation Object from the converter; mutated.
 * @param variants - Requests folded into the operation.
 * @returns Nothing; an operation without a JSON body entry is left alone.
 */
const rewriteJsonBody = (
  operation: JsonObject,
  variants: readonly RequestVariant[],
): void => {
  const content = record(record(operation.requestBody).content)
  const mediaType = Object.keys(content).find(
    (name) => name === 'application/json' || name.endsWith('+json'),
  )
  const media = mediaType === undefined ? undefined : content[mediaType]
  const bodies = variants.filter((variant) => variant.hasJsonBody)
  if (!isRecord(media) || bodies.length === 0) return
  // Two requests with the same body are one observation of it, not two.
  const different = new Map(
    bodies.map((variant) => [stableJson(variant.body), variant.body]),
  )
  media.schema = mergeBodySchemas([...different.values()])
  media.examples = namedExamples(variants)
  delete media.example
}

/**
 * Rewrite every operation that stands for several requests.
 * @param document - OpenAPI document from the converter; mutated in place.
 * @param merged - Groups found by `findMergedOperations`.
 * @returns The operations whose requests have different names. They no
 * longer carry a request name and are to be named from method and path.
 */
export const applyMergedRequests = (
  document: JsonObject,
  merged: readonly MergedOperation[],
): JsonObject[] => {
  const renamed: JsonObject[] = []
  for (const { method, path, variants, renamed: differ } of merged) {
    const operation = record(record(document.paths)[path])[method]
    if (!isRecord(operation)) continue
    rewriteJsonBody(operation, variants)
    if (!differ) continue
    const names = [...new Set(variants.map((variant) => variant.name))]
    operation.summary = `${method.toUpperCase()} ${path}`
    const combined = `Combines ${variants.length} Postman requests that share this method and path: ${names.map((name) => `"${name}"`).join(', ')}. Each request with a JSON body is kept as a named request example.`
    const { description } = operation
    operation.description =
      typeof description === 'string' && description.trim()
        ? `${description.trim()}\n\n${combined}`
        : combined
    renamed.push(operation)
  }
  return renamed
}
