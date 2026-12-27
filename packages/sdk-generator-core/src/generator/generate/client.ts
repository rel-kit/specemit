import type { InlineClientSource } from './client.types'
export type { InlineClientSource } from './client.types'
import { createRequire } from 'node:module'
import path from 'node:path'

import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'
import { isStandaloneClient } from '@specemit/sdk-generator-shared/utils/core/config'
import type { GeneratedSdkArtifactInput } from './artifacts'

/**
 * Require used by SDK generation.
 */
const require = createRequire(import.meta.url)

/**
 * Resolve inline client source paths according to the SDK generation contract.
 * @param moduleName - Name of the emitted module or namespace.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The `readonly string[]` result.
 */
export const resolveInlineClientSourcePaths = (
  moduleName: string,
  config: Pick<SdkRenderOptions, 'client'>,
): readonly string[] => {
  if (!isStandaloneClient(config) || !config.client.inline) {
    return []
  }

  const clientModulePath = path.normalize(require.resolve(moduleName))
  const clientModulePathComponents = clientModulePath.split(path.sep)
  const clientSrcPath = [
    ...clientModulePathComponents.slice(
      0,
      clientModulePathComponents.indexOf('dist'),
    ),
    'src',
  ].join(path.sep)

  return [
    ...['index.ts', 'types.ts', 'utils.ts'].map((file) =>
      path.resolve(clientSrcPath, file),
    ),
    path.resolve(clientSrcPath, 'node', 'index.ts'),
  ]
}

/**
 * Build inline client artifacts while retaining the SDK generation conventions.
 * @param moduleName - Name of the emitted module or namespace.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @param sources - Immutable source texts used by the renderer.
 * @returns The `GeneratedSdkArtifactInput[]` result.
 */
export const createInlineClientArtifacts = (
  moduleName: string,
  config: Pick<SdkRenderOptions, 'client'>,
  sources: readonly InlineClientSource[] = [],
): GeneratedSdkArtifactInput[] => {
  if (!isStandaloneClient(config) || !config.client.inline) {
    return []
  }

  const sourceByName = new Map(
    sources.map((source) => [path.basename(source.path), source.content]),
  )

  /**
   * Core artifacts for SDK generation.
   */
  const coreArtifacts = ['index.ts', 'types.ts', 'utils.ts'].map((file) => ({
    content: sourceByName.get(file) ?? '',
    kind: 'runtime' as const,
    path: `core/${file}`,
  }))

  const nodeIndexFile =
    sources.find((source) =>
      source.path.endsWith(`${path.sep}node${path.sep}index.ts`),
    )?.content ?? ''

  return [
    ...coreArtifacts,
    {
      content: nodeIndexFile.replaceAll('../', './core/'),
      kind: 'source',
      path: 'client.ts',
    },
  ]
}
