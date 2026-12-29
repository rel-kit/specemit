/**
 * Finds credentials a Postman request sends as a header or a query parameter,
 * and names the security scheme that stands for each. Collections often
 * authenticate without an `auth` block: PayTabs sends
 * `authorization: {{server_key}}` on every request. The import used to strip
 * such a field and report a "runtime placeholder" that no output contained,
 * so the generated SDK and MCP server had no way to authenticate.
 *
 * `postman-credential-fields.ts` decides which fields are credentials.
 * `findRequestCredentials` runs on the working copy of the collection before
 * its values are redacted, because the value tells a bearer token from a
 * basic credential. It only reads the scheme word; no value is kept.
 * `credentialNotice` words the diagnostic `postman-input.ts` records for the
 * field, and `postman-credential-schemes.ts` declares the schemes in the
 * converted document. Every function is pure and synchronous.
 */
import {
  isRecord,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { apiKeyPlacements, apiKeySchemeName } from './postman-apikey-auth'
import { schemeFor } from './postman-credential-fields'
import type {
  ApiKeyPlacement,
  CollectionValue,
  CredentialLocation,
  CredentialScheme,
  RequestCredential,
} from './postman-request-credentials.types'

/**
 * Choose the key a scheme is first declared under.
 * @param scheme - Scheme chosen for a request field.
 * @param collectionKeys - API key placements of the collection's own auth.
 * @returns The converter's key for bearer, basic and a key the collection
 * auth already declares; otherwise the field name in camelCase followed by
 * `Header` or `Query`, such as `authorizationHeader`. Two different fields
 * can share this key; `withDistinctKeys` tells them apart.
 */
const schemeKey = (
  scheme: CredentialScheme,
  collectionKeys: readonly ApiKeyPlacement[],
): string => {
  if (scheme.type === 'http') return `${scheme.scheme}Auth`
  const declared = collectionKeys[0]
  if (
    declared?.in === scheme.in &&
    declared.name.toLowerCase() === scheme.name.toLowerCase()
  )
    return apiKeySchemeName
  const words = scheme.name.split(/[^a-zA-Z0-9]+/).filter(Boolean)
  const camel = words
    .map((word, index) =>
      index === 0
        ? word.toLowerCase()
        : `${word.charAt(0).toUpperCase()}${word.slice(1).toLowerCase()}`,
    )
    .join('')
  return `${camel || 'credential'}${scheme.in === 'query' ? 'Query' : 'Header'}`
}

/**
 * Name what a scheme stands for, apart from its key.
 * @param scheme - Scheme chosen for a request field.
 * @returns Text equal for two schemes exactly when they describe the same
 * credential. Header names compare without case, as HTTP reads them.
 */
const schemeIdentity = (scheme: CredentialScheme): string =>
  scheme.type === 'http'
    ? `http ${scheme.scheme}`
    : `${scheme.in} ${scheme.in === 'header' ? scheme.name.toLowerCase() : scheme.name}`

/**
 * Give different credentials that share a scheme key a key of their own.
 * @param credentials - Credentials with the key `schemeKey` chose.
 * @returns The credentials in the same order. The first credential declared
 * under a key keeps it; a different one (`x_api_key` after `X-Api-Key`, both
 * `xApiKeyHeader`) gets a numbered key such as `xApiKeyHeader2`.
 * @remarks
 * A derived key always ends in `Header` or `Query`, so it cannot collide
 * with the converter's own `bearerAuth`, `basicAuth` or `apikeyAuth`.
 */
const withDistinctKeys = (
  credentials: readonly RequestCredential[],
): RequestCredential[] => {
  const identities = new Map<string, string[]>()
  return credentials.map((credential) => {
    const known = identities.get(credential.schemeName) ?? []
    const identity = schemeIdentity(credential.scheme)
    if (!known.includes(identity)) known.push(identity)
    identities.set(credential.schemeName, known)
    const position = known.indexOf(identity)
    return position === 0
      ? credential
      : { ...credential, schemeName: `${credential.schemeName}${position + 1}` }
  })
}

/**
 * Find the credentials among one list of header or query entries.
 * @param entries - `request.header` or `request.url.query`; anything but a
 * list of entries yields nothing.
 * @param location - Part of the request the list belongs to.
 * @param pointers - Pointer of the owning item and of the list itself.
 * @param collectionKeys - API key placements of the collection's own auth.
 * @returns One record per enabled entry that carries a non-empty credential.
 */
const credentialsIn = (
  entries: CollectionValue,
  location: CredentialLocation,
  pointers: { readonly item: string; readonly list: string },
  collectionKeys: readonly ApiKeyPlacement[],
): RequestCredential[] => {
  if (!Array.isArray(entries)) return []
  return entries.flatMap((entry, index) => {
    if (!isRecord(entry) || entry.disabled === true) return []
    const { key, value } = entry
    if (typeof key !== 'string' || typeof value !== 'string' || !value)
      return []
    const scheme = schemeFor(location, key, value.trim())
    if (!scheme) return []
    return [
      {
        requestPointer: pointers.item,
        fieldPointer: `${pointers.list}/${index}`,
        location,
        name: key,
        schemeName: schemeKey(scheme, collectionKeys),
        scheme,
      },
    ]
  })
}

/**
 * Find every credential the requests of a collection send as a field.
 * @param collection - Collection before redaction; it is not modified.
 * @returns Credentials in document order. Pointers count entries as the
 * collection lists them, disabled ones included.
 */
export const findRequestCredentials = (
  collection: JsonObject,
): RequestCredential[] => {
  const collectionKeys = apiKeyPlacements(collection)
  /**
   * Collect the credentials of a list of items and of the folders inside it.
   * @param items - An `item` list of the collection or of a folder.
   * @param pointer - JSON Pointer of the list's owner.
   * @returns Credentials of every request below `pointer`, in order.
   */
  const visit = (
    items: CollectionValue,
    pointer: string,
  ): RequestCredential[] =>
    (Array.isArray(items) ? items : []).flatMap((raw, index) => {
      const item = record(raw)
      const location = `${pointer}/item/${index}`
      if (Array.isArray(item.item)) return visit(item.item, location)
      const request = record(item.request)
      const lists = [
        ['header', request.header, `${location}/request/header`],
        ['query', record(request.url).query, `${location}/request/url/query`],
      ] as const
      return lists.flatMap(([kind, entries, list]) =>
        credentialsIn(entries, kind, { item: location, list }, collectionKeys),
      )
    })
  return withDistinctKeys(visit(collection.item, ''))
}

/**
 * Word the diagnostic for a credential that became a security scheme.
 * @param credential - Credential found on a request.
 * @returns A sentence naming the field, the scheme key and what the scheme is.
 */
export const credentialNotice = (credential: RequestCredential): string => {
  const { scheme, schemeName, location, name } = credential
  const kind =
    scheme.type === 'http'
      ? `HTTP ${scheme.scheme}`
      : `apiKey in ${scheme.in} \`${scheme.name}\``
  const field = location === 'query' ? 'query parameter' : 'header'
  return `The \`${name}\` ${field} carries a credential. Its value was left out of every output and the ${field} is declared as security scheme \`${schemeName}\` (${kind}); supply the value at runtime.`
}
