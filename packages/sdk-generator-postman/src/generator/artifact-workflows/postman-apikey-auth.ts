/**
 * Restores the real name and location of a Postman `apikey` auth. The
 * converter declares every such auth as
 * `{ type: apiKey, in: header, name: api_key }`, whatever the collection
 * says, so a collection whose key travels in `X-API-Key` produced an MCP
 * server and an SDK that send `api_key` and are refused.
 *
 * `apiKeyPlacements` reads the placements a collection declares on the
 * collection itself, its folders and its requests. `repairApiKeyScheme`
 * writes the first one into the converted document's `apikeyAuth` scheme
 * and warns when the collection declares several different ones, because the
 * converter keeps a single scheme. `postman-input.ts` runs the repair after
 * the conversion; `postman-request-credentials.ts` reuses the placements.
 * Both functions are pure apart from the mutation they document.
 */
import {
  isRecord,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type {
  ArtifactDiagnostic,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type {
  ApiKeyPlacement,
  CollectionValue,
} from './postman-request-credentials.types'

/** Key the converter gives the scheme of every `apikey` auth. */
export const apiKeySchemeName = 'apikeyAuth'

/**
 * Read one attribute of a Postman auth definition.
 * @param attributes - `auth.apikey`: a list of `{ key, value }` entries in
 * collection v2.1, or a plain object in v2.0.
 * @param key - Attribute name, such as `key` or `in`.
 * @returns The attribute's string value, or `undefined`.
 */
const authAttribute = (
  attributes: CollectionValue,
  key: string,
): string | undefined => {
  const value = Array.isArray(attributes)
    ? attributes.filter(isRecord).find((entry) => entry.key === key)?.value
    : record(attributes)[key]
  return typeof value === 'string' ? value : undefined
}

/**
 * Read the placement an `auth` object declares.
 * @param auth - A collection, folder or request `auth` value.
 * @returns The placement of an `apikey` auth whose key name is a literal;
 * `undefined` for other auth types and for a name that is empty or a variable.
 */
const placementOf = (auth: CollectionValue): ApiKeyPlacement | undefined => {
  const definition = record(auth)
  if (definition.type !== 'apikey') return undefined
  const name = authAttribute(definition.apikey, 'key')?.trim()
  if (!name || name.includes('{{')) return undefined
  const location = authAttribute(definition.apikey, 'in')
  return { name, in: location === 'query' ? 'query' : 'header' }
}

/**
 * List the API key placements a collection declares.
 * @param node - The collection, or one of its folders or request items.
 * @returns Placements in document order: the node's own auth, its request's
 * auth, then those of its child items.
 */
export const apiKeyPlacements = (node: JsonObject): ApiKeyPlacement[] => {
  const own = [node.auth, record(node.request).auth].flatMap((auth) => {
    const placement = placementOf(auth)
    return placement ? [placement] : []
  })
  const children = Array.isArray(node.item) ? node.item.filter(isRecord) : []
  return [...own, ...children.flatMap(apiKeyPlacements)]
}

/**
 * Write the collection's API key name and location into the converted scheme.
 * @param document - OpenAPI document from the converter; its `apikeyAuth`
 * scheme is changed in place. A document without that scheme is left alone.
 * @param collection - Collection the document was converted from.
 * @param diagnostics - Receives a warning when the collection declares
 * different placements and only the first can be kept.
 * @returns Nothing.
 */
export const repairApiKeyScheme = (
  document: JsonObject,
  collection: JsonObject,
  diagnostics: ArtifactDiagnostic[],
): void => {
  const schemes = record(record(document.components).securitySchemes)
  const scheme = schemes[apiKeySchemeName]
  const placements = apiKeyPlacements(collection)
  const [first] = placements
  if (!isRecord(scheme) || !first) return
  scheme.name = first.name
  scheme.in = first.in
  const distinct = new Set(placements.map((item) => `${item.in} ${item.name}`))
  if (distinct.size > 1)
    diagnostics.push({
      code: 'POSTMAN_APIKEY_AUTH_AMBIGUOUS',
      severity: 'warning',
      phase: 'postman-import',
      message: `The collection declares ${distinct.size} different API key placements; security scheme \`${apiKeySchemeName}\` uses the first, ${first.in} \`${first.name}\`.`,
      pointer: `/components/securitySchemes/${apiKeySchemeName}`,
      inferred: true,
    })
}
