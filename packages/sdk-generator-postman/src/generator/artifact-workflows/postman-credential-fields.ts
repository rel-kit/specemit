/**
 * Decides whether a Postman header or query entry is a credential, and which
 * OpenAPI security scheme describes it. `Authorization` always is one: a
 * `Bearer` or `Basic` value gives the HTTP scheme, anything else an API key in
 * that header. Other fields qualify by name through two allow-lists, so a
 * request detail such as `X-CSRF-Token` or a paging token is never mistaken
 * for a credential. `postman-request-credentials.ts` is the only caller; the
 * function is pure and reads no more of a value than its scheme word.
 */
import type {
  CredentialLocation,
  CredentialScheme,
} from './postman-request-credentials.types'

/**
 * Header names that carry a credential, besides `Authorization`. Names are
 * compared after `fieldKey` lower-cases them and removes an `X-` prefix and
 * every separator, so `X-API-Key`, `api_key` and `ApiKey` are all `apikey`.
 * The list is an allow-list on purpose: a name that merely contains `token`
 * (`X-CSRF-Token`, `X-Request-Token`, `X-Idempotency-Token`) is a request
 * detail, and turning it into a security scheme would make every generated
 * client demand a credential the API never asked for.
 */
const credentialHeaders = new Set([
  'apikey',
  'apisecret',
  'apitoken',
  'accesskey',
  'accesstoken',
  'authkey',
  'authtoken',
  'clientsecret',
  'privatekey',
  'secret',
  'secretkey',
  'serverkey',
  'token',
])

/**
 * Query parameter names that carry a credential, compared like the header
 * names. Paging and continuation tokens (`page_token`, `next_token`) are not
 * among them.
 */
const credentialQueries = new Set([
  'apikey',
  'apitoken',
  'accesstoken',
  'authtoken',
  'token',
])

/**
 * Reduce a field name to the form the allow-lists are written in.
 * @param name - Header or query parameter name as written.
 * @returns The name in lower case without an `x-` prefix or separators.
 */
const fieldKey = (name: string): string =>
  name
    .toLowerCase()
    .replace(/^x[-_]/, '')
    .replace(/[^a-z0-9]/g, '')

/**
 * Choose the security scheme for one header or query entry.
 * @param location - Part of the request the entry belongs to.
 * @param name - Header or query parameter name as written.
 * @param value - The entry's value; only its leading scheme word is read.
 * @returns The scheme, or `undefined` when the entry is not a credential. A
 * name that contains a Postman variable (`{{header}}`) is not known until
 * the request runs, so it never becomes a scheme.
 */
export const schemeFor = (
  location: CredentialLocation,
  name: string,
  value: string,
): CredentialScheme | undefined => {
  if (name.includes('{{')) return undefined
  if (location === 'query')
    return credentialQueries.has(fieldKey(name))
      ? { type: 'apiKey', in: 'query', name }
      : undefined
  if (name.toLowerCase() !== 'authorization')
    return credentialHeaders.has(fieldKey(name))
      ? { type: 'apiKey', in: 'header', name }
      : undefined
  if (/^bearer\s/i.test(value)) return { type: 'http', scheme: 'bearer' }
  if (/^basic\s/i.test(value)) return { type: 'http', scheme: 'basic' }
  return { type: 'apiKey', in: 'header', name }
}
