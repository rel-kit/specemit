/**
 * Warns when the default base URL of a generated SDK is relative. A contract
 * whose first server is `/api/v3` (Swagger Petstore 3) has no host, so the
 * generated client would call `/api/v3/pet`: that resolves against the page
 * in a browser and fails in Node. `oop.ts` calls `recordRelativeBaseUrlIssue`
 * (through `sdkOutputIssues.ts`) with the base URL it writes into the client;
 * the SDK is generated as before and the warning tells the user to pass an
 * absolute `baseUrl` to the client. The warning names the contract's server
 * entry, and points at `/servers/0/url`, only when the URL was read from it:
 * a base URL set for the run, or one a Swagger 2 document builds from
 * `basePath` without a `host`, is described as what it is.
 */
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import { asNode } from './operationContract'
import type { ContractNode } from './operationContract.types'
import type { BaseUrlOrigin, BaseUrlWording } from './baseUrlIssue.types'
export type { BaseUrlOrigin } from './baseUrlIssue.types'

/** Code of the warning about a relative default base URL. */
export const relativeBaseUrlCode = 'SDK_BASE_URL_RELATIVE'

/**
 * Tell whether a base URL names a host.
 * @param baseUrl - Default base URL of the generated client.
 * @returns True when it starts with a scheme and `//`, or with `//`; a server variable template such as `{scheme}://host` also counts.
 */
const isAbsolute = (baseUrl: string): boolean =>
  /^([a-z][a-z0-9+.-]*:)?\/\//i.test(baseUrl) || baseUrl.startsWith('{')

/**
 * Find where the default base URL of a client comes from.
 * @param document - The source contract.
 * @param isConfigured - True when the run set the base URL itself and the contract was not read for it.
 * @returns `option` for a configured base URL, `servers` when the contract's first server entry has a URL, otherwise `contract`: a Swagger 2 document builds the URL from `host` and `basePath`.
 */
export const baseUrlOrigin = (
  document: ContractNode,
  isConfigured: boolean,
): BaseUrlOrigin => {
  if (isConfigured) return 'option'
  const [first] = Array.isArray(document.servers) ? document.servers : []
  return typeof asNode(first)?.url === 'string' ? 'servers' : 'contract'
}

/**
 * Word the warning for one origin.
 * @param baseUrl - Relative base URL written into the generated client.
 * @param origin - Where that URL comes from.
 * @returns The sentence that names the source, and the JSON Pointer of the server entry when the URL was read from it.
 */
const describe = (baseUrl: string, origin: BaseUrlOrigin): BaseUrlWording => {
  if (origin === 'servers')
    return {
      subject: `The contract's server URL "${baseUrl}" is relative`,
      pointer: '/servers/0/url',
    }
  return origin === 'option'
    ? { subject: `The base URL "${baseUrl}" set for this run is relative` }
    : { subject: `The contract names no host for its base path "${baseUrl}"` }
}

/**
 * Record a warning when the client's default base URL is relative.
 * @param client - SDK client being generated; its `issues` array is replaced by one that also holds the warning.
 * @param baseUrl - Default base URL written into the generated client.
 * @param origin - Where that URL comes from, from `baseUrlOrigin`; the warning names the contract's server entry only for `servers`.
 * @returns Nothing; no warning is added for an empty or absolute URL, or when the client already has one.
 */
export const recordRelativeBaseUrlIssue = (
  client: Pick<Client, 'issues'>,
  baseUrl: string,
  origin: BaseUrlOrigin,
): void => {
  const issues = client.issues ?? []
  if (baseUrl === '' || isAbsolute(baseUrl)) return
  if (issues.some((item) => item.code === relativeBaseUrlCode)) return
  const { subject, pointer } = describe(baseUrl, origin)
  client.issues = [
    ...issues,
    {
      blocking: false,
      code: relativeBaseUrlCode,
      message: `${subject}, so the generated client has no host to call. Pass an absolute \`baseUrl\` when creating the client.`,
      severity: 'warning',
      sourceLocation: { kind: 'openapi', ...(pointer ? { pointer } : {}) },
    },
  ]
}
