/**
 * Chooses which security requirements of a contract the authentication
 * samples are built from, and whether the sample configuration needs the
 * browser credentials options. The README (`oop.ts`) and the SDK docs
 * (`docs/artifacts.ts`, `docs/model.ts`, `docs/preview.ts`) all read their
 * sample from here, so a docs page shows the same credentials as the README
 * (issue 60): the document-level requirements, else those of the first
 * operation in document order that declares any, else nothing for a public
 * API. The README passes the operations it covers, so both pick the same
 * operation whatever order the parser grouped them in.
 *
 * `WITH_CREDENTIALS` and `CREDENTIALS` make a browser attach cookies. They
 * are part of the sample only when some requirement of the contract is an
 * API key in a cookie; every other API used to be shown with them too. Pure
 * and synchronous, over the facts `security.ts` reads.
 */
import { authSample, resourceAuthLines } from './authSample'
import type {
  ContractAuthSample,
  CredentialsOptions,
  SecuritySource,
} from './authSampleSource.types'
import {
  collectOperationSecurityMap,
  collectSecurityRequirements,
} from './security'
import type { NormalizedSecurityRequirement } from './security.types'
import { fallbackSdkExampleCall } from './sdkExampleCall'
import type { SdkExampleCall } from './sdkExampleCall.types'

export type {
  ContractAuthSample,
  CredentialsOptions,
} from './authSampleSource.types'

/**
 * Choose the requirements the authentication sample is built from.
 * @param openApi - Source contract.
 * @param covered - Keys (`GET /pets`) of the operations the output covers; defaults to every operation of the contract.
 * @returns The document-level requirements when there are any, else those of the first covered operation, in document order, that has some, else an empty list.
 */
export const sampledSecurityRequirements = (
  openApi: SecuritySource,
  covered?: ReadonlySet<string>,
): readonly NormalizedSecurityRequirement[] => {
  const global = collectSecurityRequirements(openApi)
  if (global.length > 0) return global
  const first = [...collectOperationSecurityMap(openApi).entries()].find(
    ([key, requirements]) =>
      requirements.length > 0 && (covered === undefined || covered.has(key)),
  )
  return first?.[1] ?? []
}

/**
 * Build the key `sampledSecurityRequirements` knows an operation by.
 * @param operation - Method and path of a parsed operation.
 * @returns The upper-case method, a space and the path, as `collectOperationSecurityMap` keys its entries.
 */
export const securityOperationKey = (operation: {
  readonly method: string
  readonly path: string
}): string => `${operation.method.toUpperCase()} ${operation.path}`

/**
 * Tell whether a contract authenticates with a cookie anywhere.
 * @param openApi - Source contract.
 * @returns True when a document-level or operation-level requirement names an API key scheme sent in a cookie.
 */
export const usesCookieAuth = (openApi: SecuritySource): boolean =>
  [
    collectSecurityRequirements(openApi),
    ...collectOperationSecurityMap(openApi).values(),
  ]
    .flat()
    .flatMap((requirement) => requirement.schemes)
    .some((scheme) => scheme.type === 'apiKey' && scheme.in === 'cookie')

/**
 * Build the credentials options of a sample client configuration.
 * @param openApi - Source contract.
 * @returns `WITH_CREDENTIALS` and `CREDENTIALS` when the contract uses cookie authentication, otherwise an empty object.
 */
export const credentialsOptions = (
  openApi: SecuritySource,
): CredentialsOptions =>
  usesCookieAuth(openApi)
    ? { WITH_CREDENTIALS: true, CREDENTIALS: 'include' }
    : {}

/**
 * Build everything a docs page shows about authenticating to a contract.
 * @param openApi - Source contract.
 * @returns The sampled requirements, the sample `authSample` builds from them and the credentials options; for a public API the requirements are empty and the sample holds no credentials.
 */
export const contractAuthSample = (
  openApi: SecuritySource,
): ContractAuthSample => {
  const requirements = sampledSecurityRequirements(openApi)
  return {
    requirements,
    sample: authSample(requirements),
    credentials: credentialsOptions(openApi),
  }
}

/**
 * Render the lines that set the sample credentials on an existing client.
 * @param openApi - Source contract.
 * @returns The setter lines of `contractAuthSample`; empty for a public API.
 */
export const clientAuthSetupLines = (
  openApi: SecuritySource,
): readonly string[] => contractAuthSample(openApi).sample.setupLines

/**
 * Render the lines that set the sample credentials on the example resource.
 * @param openApi - Source contract.
 * @param example - Example call the page shows; its accessor names the resource.
 * @returns The lines of `resourceAuthLines` for that resource; query credentials are left out when the example is the raw client fallback, which has no `setQuery`. Empty for a public API.
 */
export const exampleResourceAuthLines = (
  openApi: SecuritySource,
  example: SdkExampleCall,
): string[] =>
  resourceAuthLines(
    contractAuthSample(openApi).sample,
    example.resourcePath,
    example !== fallbackSdkExampleCall,
  )
