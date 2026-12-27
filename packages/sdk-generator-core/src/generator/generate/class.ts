import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'
import { getHttpRequestName } from './utils/getHttpRequestName'
import type { Templates } from './utils/handlebars'
import { sortByName } from '../../utils/core/sort'
import type { GeneratedSdkArtifactInput } from './artifacts'

/**
 * Build client class artifact while retaining the SDK generation conventions.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param templates - Compiled Handlebars pack isolated to its owning invocation.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `GeneratedSdkArtifactInput | undefined` result.
 */
export const createClientClassArtifact = (
  client: Client,
  templates: Templates,
  config: SdkRenderOptions,
): GeneratedSdkArtifactInput | undefined => {
  if (!config.name) {
    return undefined
  }

  return {
    content: templates?.client?.({
      $config: config,
      ...client,
      httpRequest: getHttpRequestName(config.client),
      models: sortByName(client.models),
      services: sortByName(client.services),
    }),
    kind: 'source',
    path: `${config.name}.ts`,
  }
}
