/**
 * Declares the credentials found by `postman-request-credentials.ts` in the
 * OpenAPI document converted from a collection. Each credential becomes a
 * Security Scheme Object under `components.securitySchemes` and a security
 * requirement: on the document when every request of the collection carries
 * it, otherwise on the operations whose requests do. The header or query
 * parameter the converter kept for the field is removed, since the scheme
 * now describes it and its example would only show a placeholder.
 *
 * The credentials of one request are required together, in one requirement
 * object, whatever order the request lists them in. They are added to the
 * requirements already present; only an `Authorization` scheme that meets a
 * different `Authorization` scheme becomes an alternative instead, because
 * one request cannot send two `Authorization` values. When requests that
 * were merged into one operation carry different credentials, each request
 * is one alternative, and a request without any makes the operation's
 * security optional (`{}`); `postman-security-requirements.ts` holds that
 * arithmetic. `postman-input.ts` calls
 * `applyRequestCredentials` after the conversion; it mutates the document
 * and never throws.
 */
import {
  isRecord,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import {
  combine,
  distinct,
  requirementKey,
  requirements,
} from './postman-security-requirements'
import type {
  RequestCredential,
  RequestRoute,
} from './postman-request-credentials.types'

/**
 * Remove the parameter the converter kept for a credential field.
 * @param operation - Operation Object; its `parameters` is rewritten.
 * @param credential - Credential whose field is now a security scheme.
 * @returns Nothing.
 */
const dropParameter = (
  operation: JsonObject,
  credential: RequestCredential,
): void => {
  if (!Array.isArray(operation.parameters)) return
  const sameName = (name: string) =>
    credential.location === 'header'
      ? name.toLowerCase() === credential.name.toLowerCase()
      : name === credential.name
  const rest = operation.parameters.filter(
    (parameter) =>
      !isRecord(parameter) ||
      parameter.in !== credential.location ||
      !sameName(String(parameter.name)),
  )
  if (rest.length > 0) operation.parameters = rest
  else delete operation.parameters
}

/**
 * Set the security of one operation from the requests folded into it.
 * @param operation - Operation Object; mutated.
 * @param carried - Credentials of each request of the operation, one list
 * per request.
 * @param inForce - Document requirements before and after this module ran.
 * @param schemes - `components.securitySchemes` of the document.
 * @returns Nothing.
 * @remarks
 * Each request contributes one alternative: its own credentials added to the
 * requirements the operation already had. A request that carries none
 * contributes those requirements unchanged, or `{}` when there are none, so
 * a credential only some of the merged requests send stays optional.
 */
const secureOperation = (
  operation: JsonObject,
  carried: readonly (readonly RequestCredential[])[],
  inForce: { readonly before: JsonObject[]; readonly after: JsonObject[] },
  schemes: JsonObject,
): void => {
  for (const credential of carried.flat()) dropParameter(operation, credential)
  const own = operation.security !== undefined
  const base = own ? requirements(operation.security) : inForce.before
  const alternatives = distinct(
    carried.flatMap((credentials) => {
      const names = [...new Set(credentials.map((item) => item.schemeName))]
      const list = combine(base, names, schemes)
      return list.length > 0 ? list : [{}]
    }),
  )
  const next = alternatives.every((item) => Object.keys(item).length === 0)
    ? []
    : alternatives
  const text = (list: readonly JsonObject[]) =>
    list.map(requirementKey).join(' | ')
  // An operation that would repeat what it inherits or already says stays as it is.
  if (text(next) !== text(own ? base : inForce.after)) operation.security = next
}

/**
 * Declare request credentials as security schemes of the converted document.
 * @param document - OpenAPI document from the converter; mutated in place.
 * @param credentials - Credentials found on the collection's requests.
 * @param routes - Method and path of every request, by item pointer.
 * @returns Nothing; a collection without such credentials changes nothing.
 */
export const applyRequestCredentials = (
  document: JsonObject,
  credentials: readonly RequestCredential[],
  routes: readonly RequestRoute[],
): void => {
  if (credentials.length === 0) return
  const components = record(document.components)
  const schemes = record(components.securitySchemes)
  document.components = { ...components, securitySchemes: schemes }
  // The converter's own scheme of that key describes the same credential.
  for (const { schemeName, scheme } of credentials)
    schemes[schemeName] ??= { ...scheme }
  const carriedBy = (pointer: string) =>
    credentials.filter((item) => item.requestPointer === pointer)
  const everywhere = [...new Set(credentials.map((item) => item.schemeName))]
    .filter((name) =>
      routes.every(({ pointer }) =>
        carriedBy(pointer).some((item) => item.schemeName === name),
      ),
    )
    .sort()
  const before = requirements(document.security)
  const after = combine(before, everywhere, schemes)
  if (everywhere.length > 0) document.security = after
  const operations = new Map<string, RequestRoute[]>()
  for (const route of routes) {
    const key = `${route.method.toLowerCase()} ${route.path}`
    operations.set(key, [...(operations.get(key) ?? []), route])
  }
  for (const variants of operations.values()) {
    // Every group was created with the route that named it.
    const { method, path } = variants[0]!
    const operation = record(record(document.paths)[path])[method.toLowerCase()]
    if (!isRecord(operation)) continue
    const carried = variants.map(({ pointer }) => carriedBy(pointer))
    secureOperation(operation, carried, { before, after }, schemes)
  }
}
