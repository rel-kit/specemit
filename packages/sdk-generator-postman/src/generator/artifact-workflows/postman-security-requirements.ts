/**
 * Arithmetic over OpenAPI Security Requirement Objects for
 * `postman-credential-schemes.ts`. A `security` list holds alternatives; the
 * schemes inside one requirement object are all required together.
 *
 * `combine` adds the schemes one request carries to the requirements already
 * in force. It takes them as a set, so the order a request lists its headers
 * in cannot change the result. `distinct` removes repeated alternatives and
 * `requirementKey` compares requirements without regard to key order. Every
 * function is pure.
 */
import { isRecord } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { CollectionValue } from './postman-request-credentials.types'

/**
 * Tell whether a declared scheme travels in the `Authorization` header.
 * @param scheme - A member of `components.securitySchemes`.
 * @returns True for HTTP, OAuth 2 and OpenID Connect schemes and for an API
 * key in that header.
 */
const usesAuthorization = (scheme: CollectionValue): boolean => {
  if (!isRecord(scheme)) return false
  if (scheme.type !== 'apiKey')
    return ['http', 'oauth2', 'openIdConnect'].includes(String(scheme.type))
  return (
    scheme.in === 'header' &&
    String(scheme.name).toLowerCase() === 'authorization'
  )
}

/**
 * Read a `security` value as a list of requirement objects.
 * @param value - `security` of the document or of an operation.
 * @returns Its requirement objects; an absent value yields none.
 */
export const requirements = (value: CollectionValue): JsonObject[] =>
  (Array.isArray(value) ? value : []).filter(isRecord)

/**
 * Name a requirement by the schemes it holds, whatever their order.
 * @param requirement - Security Requirement Object.
 * @returns Its scheme keys, sorted and joined.
 */
export const requirementKey = (requirement: JsonObject): string =>
  Object.keys(requirement).sort().join(' & ')

/**
 * Drop repeated alternatives and put the empty one last.
 * @param list - Security requirements, possibly with repeats.
 * @returns Each distinct requirement once; `{}` (no credential) at the end.
 */
export const distinct = (list: readonly JsonObject[]): JsonObject[] => {
  const byKey = new Map(list.map((item) => [requirementKey(item), item]))
  const kept = [...byKey.values()]
  return [
    ...kept.filter((item) => Object.keys(item).length > 0),
    ...kept.filter((item) => Object.keys(item).length === 0),
  ]
}

/**
 * Add the schemes one request carries to the requirements already in force.
 * @param existing - Requirements in force before the request is considered.
 * @param own - Keys of the schemes the request carries, in any order.
 * @param schemes - `components.securitySchemes`, to tell which schemes use
 * the `Authorization` header.
 * @returns The new alternatives; `existing` is not modified.
 * @remarks
 * Everything one request sends is required together, so `own` always ends up
 * in a single requirement object. An existing requirement receives all of
 * it, unless it already holds a different `Authorization` scheme: one request
 * cannot send two `Authorization` values, so there the request's own set is
 * added as an alternative.
 */
export const combine = (
  existing: readonly JsonObject[],
  own: readonly string[],
  schemes: JsonObject,
): JsonObject[] => {
  if (own.length === 0) return [...existing]
  const requirement = (names: readonly string[]): JsonObject =>
    Object.fromEntries(names.map((name) => [name, []]))
  const viaHeader = (name: string) => usesAuthorization(schemes[name])
  const ownHeader = own.filter(viaHeader)
  const rest = requirement(own.filter((name) => !viaHeader(name)))
  const all = requirement(own)
  if (existing.length === 0) return [all]
  return distinct(
    existing.flatMap((item) => {
      const names = Object.keys(item)
      const clash =
        ownHeader.length > 0 &&
        names.some((name) => viaHeader(name) && !ownHeader.includes(name))
      if (names.length === 0) return [item, all]
      return clash ? [{ ...item, ...rest }, all] : [{ ...item, ...all }]
    }),
  )
}
