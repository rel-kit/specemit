import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'

/**
 * Resolve server from the supplied openapi parsing inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @returns The `string` result.
 */
export const getServer = (openApi: OpenApi): string => {
  const server = openApi.servers?.[0]
  const variables = server?.variables || {}
  let url = server?.url || ''
  Object.entries(variables).forEach(([name, variable]) => {
    url = url.replace(`{${name}}`, variable.default)
  })
  return url.replace(/\/$/g, '')
}
