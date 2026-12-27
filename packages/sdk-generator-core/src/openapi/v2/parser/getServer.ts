import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApi'

/**
 * Get the base server url.
 * @param openApi
 * @returns The `string` result.
 */
export const getServer = (openApi: OpenApi): string => {
  const scheme = openApi.schemes?.[0] || 'http'
  const host = openApi.host
  const basePath = openApi.basePath || ''
  const url = host ? `${scheme}://${host}${basePath}` : basePath
  return url.replace(/\/$/g, '')
}
