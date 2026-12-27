import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'
import { getHttpRequestName } from './utils/getHttpRequestName'
import type { Templates } from './utils/handlebars'
import type { GeneratedSdkArtifactInput } from './artifacts'

/**
 * Build core artifacts while retaining the SDK generation conventions.
 * @param client - Parsed generator client whose model and operation identities are preserved.
 * @param templates - Compiled Handlebars pack isolated to its owning invocation.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param runtime - Caller-selected runtime capabilities or options for this execution boundary.
 * @returns The `GeneratedSdkArtifactInput[]` result.
 */
export const createCoreArtifacts = (
  client: Client,
  templates: Templates,
  config: SdkRenderOptions,
  runtime?: {
    /**
     * Custom request content retained by the SDK generation contract.
     */
    readonly customRequestContent?: string | undefined
  },
): GeneratedSdkArtifactInput[] => {
  if (!config.exportCore) {
    return []
  }

  const context = {
    httpRequest: getHttpRequestName(config.client),
    server: config.base !== undefined ? config.base : client.server,
    version: client.version,
  }

  /**
   * Build runtime artifact while retaining the SDK generation conventions.
   * @param fileName - Filename selected for emitted output or source attribution.
   * @param content - Exact text or bytes consumed by this boundary.
   * @returns The `GeneratedSdkArtifactInput` result.
   */
  const createRuntimeArtifact = (
    fileName: string,
    content: string,
  ): GeneratedSdkArtifactInput => ({
    content,
    kind: 'runtime',
    path: `core/${fileName}`,
  })

  const artifacts: GeneratedSdkArtifactInput[] = [
    createRuntimeArtifact(
      'OpenAPI.ts',
      templates?.core?.settings({
        $config: config,
        ...context,
      }),
    ),
    createRuntimeArtifact(
      'ApiError.ts',
      templates?.core?.apiError?.({
        $config: config,
        ...context,
      }),
    ),
    createRuntimeArtifact(
      'ApiRequestOptions.ts',
      templates?.core?.apiRequestOptions?.({
        $config: config,
        ...context,
      }),
    ),
    createRuntimeArtifact(
      'ApiResult.ts',
      templates?.core?.apiResult({
        $config: config,
        ...context,
      }),
    ),
  ]

  artifacts.push(
    createRuntimeArtifact(
      'CancelablePromise.ts',
      templates?.core?.cancelablePromise?.({
        $config: config,
        ...context,
      }),
    ),
  )

  if (!config.request) {
    artifacts.push(
      createRuntimeArtifact(
        'request.ts',
        templates?.core?.request?.({
          $config: config,
          ...context,
        }),
      ),
    )
  }

  if (config.name) {
    artifacts.push(
      createRuntimeArtifact(
        'BaseHttpRequest.ts',
        templates?.core?.baseHttpRequest?.({
          $config: config,
          ...context,
        }),
      ),
      createRuntimeArtifact(
        `${context.httpRequest}.ts`,
        templates?.core?.httpRequest?.({
          $config: config,
          ...context,
        }),
      ),
    )
  }

  if (config.request) {
    artifacts.push(
      createRuntimeArtifact('request.ts', runtime?.customRequestContent ?? ''),
    )
  }

  return artifacts
}
