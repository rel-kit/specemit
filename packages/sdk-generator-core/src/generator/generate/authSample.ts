/**
 * Derives the authentication sample of a generated SDK from the contract's
 * security schemes. The README (`oop.ts`) and the SDK configuration docs
 * (`docs/artifacts.ts`, `docs/model.ts`, `docs/preview.ts`) used to print
 * `Authorization: 'Bearer YOUR_BEARER_TOKEN'` for every API. They now pass the
 * requirements from `security.ts` here and print what the first requirement
 * needs: a bearer token (HTTP bearer, OAuth 2, OpenID Connect), a Basic
 * header, an API key in the named header, or an API key in the query string
 * through `globalQuery`. Schemes listed together in one requirement are all
 * shown, because the API wants them together, except that one request value
 * is shown once: Basic and bearer together would be two `Authorization` keys,
 * so the first is shown and a comment says the API asks for both. Mutual TLS
 * is a client certificate, not a header, and gets a comment only. A contract
 * without security gets no credentials at all, on the client
 * (`authSample`) and on a resource (`resourceAuthLines`). What one scheme
 * needs, and what the sample leaves out, is decided in `authSchemeSamples.ts`.
 * Pure and synchronous.
 */
import { firstPerSlot, noteLines, schemeSample } from './authSchemeSamples'
import type {
  AuthSample,
  AuthSampleConfig,
  SchemeSample,
} from './authSample.types'
import type { NormalizedSecurityRequirement } from './security.types'
export type { AuthSample, AuthSampleConfig } from './authSample.types'

/**
 * Quote an object key when it is not an identifier.
 * @param name - Header or query parameter name.
 * @returns The name as written in an object literal.
 */
const keyOf = (name: string): string =>
  /^[A-Za-z_$][\w$]*$/.test(name) ? name : `'${name.replace(/'/g, "\\'")}'`

/**
 * Collect the sample entries of one request part.
 * @param samples - Scheme samples of the first requirement.
 * @param target - Request part to collect.
 * @param pick - Reads the text to show for one sample: its placeholder value or its expression.
 * @returns Name and text pairs in declared order.
 */
const entriesOf = (
  samples: readonly SchemeSample[],
  target: SchemeSample['target'],
  pick: (sample: SchemeSample) => string,
): Array<[string, string]> =>
  samples
    .filter((sample) => sample.target === target)
    .map((sample) => [sample.name, pick(sample)])

/**
 * Render the lines that set credentials on an existing client.
 * @param samples - Scheme samples of the first requirement.
 * @returns The credential constants, then one `setAuthHeaders`, `setConfig({ globalQuery })` or cookie hint per request part in use.
 */
const setupLines = (samples: readonly SchemeSample[]): string[] => {
  const literal = (target: SchemeSample['target']): string =>
    entriesOf(samples, target, (sample) => sample.expression)
      .map(([name, text]) => (name === text ? name : `${keyOf(name)}: ${text}`))
      .join(', ')
  const headers = literal('header')
  const query = literal('query')
  const cookies = literal('cookie')
  return [
    ...new Set(samples.flatMap((sample) => sample.declarations)),
    ...(headers ? [`sdk.client.setAuthHeaders({ ${headers} });`] : []),
    ...(query ? [`sdk.client.setConfig({ globalQuery: { ${query} } });`] : []),
    ...(cookies
      ? [`// Send the cookie with each call: { cookies: { ${cookies} } }`]
      : []),
  ]
}

/**
 * Build the authentication sample for a contract.
 * @param requirements - Security requirements that apply to the client, in declared order; only the first is sampled, the caller lists the others.
 * @returns Constructor options and setter lines for the first requirement; both empty when the contract declares no security. A request value two schemes share is shown once, and mutual TLS gets a comment line and no credential.
 */
export const authSample = (
  requirements: readonly NormalizedSecurityRequirement[],
): AuthSample => {
  const schemes = requirements[0]?.schemes ?? []
  const all = schemes.flatMap((scheme) => schemeSample(scheme) ?? [])
  const samples = firstPerSlot(all)
  const headers = entriesOf(samples, 'header', (sample) => sample.value)
  const query = entriesOf(samples, 'query', (sample) => sample.value)
  const config: AuthSampleConfig = {
    ...(headers.length ? { authHeaders: Object.fromEntries(headers) } : {}),
    ...(query.length ? { globalQuery: Object.fromEntries(query) } : {}),
  }
  return {
    config,
    setupLines: [...noteLines(schemes, all), ...setupLines(samples)],
  }
}

/**
 * Render the lines that set the sample credentials on one resource.
 * @param sample - Result of `authSample`.
 * @param resource - Expression of the resource, such as `sdk.pets`.
 * @param withQuery - True when the resource is a generated one, which has `setQuery`; the raw client fallback does not.
 * @returns One `setAuthHeaders` line for header credentials and one `setQuery` line for query credentials; empty when the contract declares no security, so no placeholder key is shown for a public API.
 */
export const resourceAuthLines = (
  sample: AuthSample,
  resource: string,
  withQuery: boolean,
): string[] => {
  const literal = (values: Readonly<Record<string, string>>): string =>
    Object.entries(values)
      .map(([name, value]) => `${keyOf(name)}: '${value}'`)
      .join(', ')
  const { authHeaders, globalQuery } = sample.config
  return [
    ...(authHeaders
      ? [`${resource}.setAuthHeaders({ ${literal(authHeaders)} });`]
      : []),
    ...(globalQuery && withQuery
      ? [`${resource}.setQuery({ ${literal(globalQuery)} });`]
      : []),
  ]
}
