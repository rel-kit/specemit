/**
 * Records the warnings about a generated SDK that concern the whole client
 * and not one operation: success responses that are event streams
 * (`eventStream.ts`) and a relative default base URL (`baseUrlIssue.ts`).
 * `createOopSdkArtifacts` in `oop.ts` calls `recordSdkOutputIssues` once per
 * run, before it builds the files. Each warning is added at most once; the
 * client's `issues` array is replaced, never mutated in place.
 */
import type { OpenApi } from '../../openapi/index'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import { baseUrlOrigin, recordRelativeBaseUrlIssue } from './baseUrlIssue'
import { eventStreamOperations, recordEventStreamIssue } from './eventStream'
import { contract } from './operationContract'

/**
 * Record the client-wide warnings of one generated SDK.
 * @param openApi - Source contract of the SDK.
 * @param client - SDK client being generated; its `issues` gain the warnings.
 * @param baseUrl - Default base URL written into the generated client.
 * @param isBaseConfigured - True when the run set that base URL itself, so the contract's servers were not read for it.
 * @returns Nothing.
 */
export const recordSdkOutputIssues = (
  openApi: OpenApi,
  client: Client,
  baseUrl: string,
  isBaseConfigured: boolean,
): void => {
  const document = contract(openApi)
  recordEventStreamIssue(client, eventStreamOperations(document, client))
  recordRelativeBaseUrlIssue(
    client,
    baseUrl,
    baseUrlOrigin(document, isBaseConfigured),
  )
}
