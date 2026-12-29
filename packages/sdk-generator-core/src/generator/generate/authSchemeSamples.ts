/**
 * Says what one security scheme asks of a request, for the authentication
 * sample `authSample.ts` builds: a bearer token (HTTP bearer, OAuth 2, OpenID
 * Connect), a Basic header, or an API key in a header, the query string or a
 * cookie. Mutual TLS has no sample, because its credential is a client
 * certificate and not a request value. `firstPerSlot` keeps one sample per
 * header, query parameter or cookie, since two schemes that share
 * `Authorization` cannot be two keys of one object, and `noteLines` words the
 * comments that say what was left out. Pure and synchronous.
 */
import type { SchemeSample } from './authSample.types'
import type { NormalizedSecurityScheme } from './security.types'

/** Sample of a credential sent as `Authorization: Basic …`. */
const basicSample: SchemeSample = {
  target: 'header',
  name: 'Authorization',
  value: 'Basic YOUR_BASE64_CREDENTIALS',
  expression: '`Basic ${btoa(`${username}:${password}`)}`',
  declarations: [
    "const username = 'YOUR_USERNAME';",
    "const password = 'YOUR_PASSWORD';",
  ],
}

/** Sample of a credential sent as `Authorization: Bearer …`. */
const bearerSample: SchemeSample = {
  target: 'header',
  name: 'Authorization',
  value: 'Bearer YOUR_BEARER_TOKEN',
  expression: '`Bearer ${token}`',
  declarations: ["const token = 'YOUR_BEARER_TOKEN';"],
}

/**
 * Describe where one scheme puts its credential.
 * @param scheme - Security scheme of the first requirement.
 * @returns The request part, name and sample text; any HTTP scheme other than Basic, OAuth 2 and OpenID Connect are shown as a bearer token. `undefined` for mutual TLS, whose credential is a client certificate and not a request value.
 */
export const schemeSample = (
  scheme: NormalizedSecurityScheme,
): SchemeSample | undefined => {
  if (scheme.type === 'mutualTLS') return undefined
  if (scheme.type === 'apiKey') {
    return {
      target:
        scheme.in === 'query' || scheme.in === 'cookie' ? scheme.in : 'header',
      name: scheme.key ?? scheme.name,
      value: 'YOUR_API_KEY',
      expression: 'apiKey',
      declarations: ["const apiKey = 'YOUR_API_KEY';"],
    }
  }
  const isBasic =
    scheme.type === 'basic' ||
    (scheme.type === 'http' && scheme.scheme?.toLowerCase() === 'basic')
  return isBasic ? basicSample : bearerSample
}

/**
 * Name the place one sample writes to.
 * @param sample - Scheme sample.
 * @returns Request part and name, the name folded for a header, whose names ignore case.
 */
const slotOf = (sample: SchemeSample): string =>
  `${sample.target}:${sample.target === 'header' ? sample.name.toLowerCase() : sample.name}`

/**
 * Keep one sample per request value.
 * @param samples - Scheme samples of the first requirement, in declared order.
 * @returns The first sample of each header, query parameter or cookie. Two schemes that both use `Authorization` (Basic and bearer together) cannot be shown as two keys of one object.
 */
export const firstPerSlot = (
  samples: readonly SchemeSample[],
): SchemeSample[] =>
  samples.filter(
    (sample, index) =>
      samples.findIndex((other) => slotOf(other) === slotOf(sample)) === index,
  )

/**
 * Explain what the sample leaves out.
 * @param schemes - Schemes of the first requirement.
 * @param samples - Their samples, before repeats are dropped.
 * @returns Comment lines: one when a client certificate is needed, one per request value that two schemes share.
 */
export const noteLines = (
  schemes: readonly NormalizedSecurityScheme[],
  samples: readonly SchemeSample[],
): string[] => {
  const shown = firstPerSlot(samples)
  const shared = shown.filter(
    (sample) =>
      samples.filter((other) => slotOf(other) === slotOf(sample)).length > 1,
  )
  return [
    ...(schemes.some((scheme) => scheme.type === 'mutualTLS')
      ? [
          '// This API authenticates with a client certificate (mutual TLS). Configure the certificate on the HTTP agent of your runtime; no header is sent for it.',
        ]
      : []),
    ...shared.map(
      (sample) =>
        `// This API asks for more than one credential in the ${sample.name} ${sample.target} together; only the first is shown.`,
    ),
  ]
}
