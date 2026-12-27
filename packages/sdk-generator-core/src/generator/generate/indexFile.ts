import { compiler, TypeScriptFile } from '../compiler/index'
import type { SdkRenderOptions } from '@specemit/sdk-generator-shared/types/config'

/**
 * Build index file while retaining the SDK generation conventions.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns A Promise resolving to `void`; rejections retain the boundary's error translation.
 */
export const generateIndexFile = async ({
  config,
  files,
}: {
  /**
   * Config retained by the SDK generation contract.
   */
  config: SdkRenderOptions

  /**
   * Files retained by the SDK generation contract.
   */
  files: Record<string, TypeScriptFile>
}): Promise<void> => {
  const indexFile = files.index
  if (!indexFile) {
    throw new Error('Index file was not initialized before generation.')
  }

  if (config.name) {
    indexFile.add(
      compiler.export.named({
        exports: config.name,
        module: `./${config.name}`,
      }),
    )
  }

  if (config.exportCore) {
    indexFile.add(
      "export { ApiError } from './core/ApiError';",
      "export type { ApiRequestOptions } from './core/ApiRequestOptions';",
      "export type { ApiResult } from './core/ApiResult';",
    )
    if (config.name) {
      indexFile.add("export { BaseHttpRequest } from './core/BaseHttpRequest';")
    }
    if (config.client.name !== 'angular') {
      indexFile.add(
        "export { CancelablePromise, CancelError } from './core/CancelablePromise';",
      )
    }
    indexFile.add(
      "export { OpenAPI, configureOpenAPI } from './core/OpenAPI';",
      "export type { OpenAPIConfig, OpenAPIConfigInput } from './core/OpenAPI';",
      "export { request } from './core/request';",
    )
  }

  Object.entries(files).forEach(([name, file]) => {
    if (name === 'index' || file.isEmpty()) {
      return
    }

    indexFile.add(
      compiler.export.all({
        module: `./${file.getName(false)}`,
      }),
    )
  })
}
