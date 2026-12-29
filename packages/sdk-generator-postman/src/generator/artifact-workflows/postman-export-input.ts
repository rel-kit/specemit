/**
 * Prepares the private working copy of a contract for `openapi-to-postmanv2`
 * and completes the collection it returns. `postman.ts` calls
 * `prepareConversionInput` before an export and before a sync, so both see
 * the same requests, and `declareAuthVariables` after an export.
 *
 * The converter copies three things from the contract as they are, and each
 * gave a defect in real collections: a server URL ending in `/` became
 * `{{baseUrl}}` + `/path`, so every request had `//`; an operation with two
 * tags was written once per tag folder (Slack: 253 requests for 174
 * operations); a `summary` ending in a line break became the request name.
 * The converter also refers to `{{bearerToken}}`, `{{apiKey}}` and the like
 * in `auth` without declaring them, so Postman showed them as unresolved.
 * Everything here mutates the object it is given, which the caller owns.
 */
import {
  isRecord,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type {
  ContractOperation,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/**
 * Remove trailing slashes from the server URLs of one contract node.
 * @param node - Document, path item or operation; its `servers` entries are edited in place.
 * @returns Nothing. A URL that is only slashes becomes empty: it names the root of the host that serves the contract, and `/` would give `{{baseUrl}}` + `/path` two slashes.
 */
const trimServerUrls = (node: JsonObject): void => {
  if (!Array.isArray(node.servers)) return
  for (const server of node.servers)
    if (isRecord(server) && typeof server.url === 'string')
      server.url = server.url.replace(/\/+$/, '')
}

/**
 * Prepare a working copy of a contract for conversion.
 * @param working - Private copy of the canonical document; edited in place.
 * @param operations - Operations of the canonical contract.
 * @returns Nothing. Server URLs lose trailing slashes at every level, each operation keeps only its first tag and its `summary` is trimmed.
 */
export const prepareConversionInput = (
  working: JsonObject,
  operations: ReadonlyArray<ContractOperation>,
): void => {
  trimServerUrls(working)
  for (const item of Object.values(record(working.paths)))
    if (isRecord(item)) trimServerUrls(item)
  for (const { path, method } of operations) {
    const operation = record(working.paths)[path]
    const target = isRecord(operation) ? operation[method.toLowerCase()] : null
    if (!isRecord(target)) continue
    trimServerUrls(target)
    if (Array.isArray(target.tags) && target.tags.length > 1)
      target.tags = target.tags.slice(0, 1)
    if (typeof target.summary === 'string')
      target.summary = target.summary.trim()
  }
}

/**
 * Collect the `{{variable}}` names inside one `auth` object.
 * @param auth - Collection, folder or request `auth` value; anything else has no names.
 * @returns Variable names in first-use order, with repeats.
 */
const authVariables = (auth: JsonObject[string]): string[] =>
  isRecord(auth)
    ? [...JSON.stringify(auth).matchAll(/\{\{([^{}]+)\}\}/g)].map(
        (match) => match[1] ?? '',
      )
    : []

/**
 * Collect the variable names used by `auth` anywhere in a collection.
 * @param node - Collection, folder or request item.
 * @returns Names used by the node's own `auth`, its request's `auth` and its child items, in document order.
 */
const usedAuthVariables = (node: JsonObject): string[] => [
  ...authVariables(node.auth),
  ...authVariables(record(node.request).auth),
  ...(Array.isArray(node.item)
    ? node.item.flatMap((child) =>
        isRecord(child) ? usedAuthVariables(child) : [],
      )
    : []),
]

/**
 * Declare the collection variables its authentication refers to.
 * @param collection - Converted collection; its `variable` list is extended in place.
 * @returns The names that were added, each with an empty value for the user to fill in; names already declared are left alone.
 */
export const declareAuthVariables = (collection: JsonObject): string[] => {
  const variables = Array.isArray(collection.variable)
    ? collection.variable
    : []
  const declared = new Set(
    variables.flatMap((variable) =>
      isRecord(variable) && typeof variable.key === 'string'
        ? [variable.key]
        : [],
    ),
  )
  const added = [...new Set(usedAuthVariables(collection))].filter(
    (name) => name !== '' && !declared.has(name),
  )
  collection.variable = [
    ...variables,
    ...added.map((key) => ({ key, value: '', type: 'string' })),
  ]
  return added
}
