import type { Config } from '@specemit/sdk-generator-shared/types/config'

/**
 * Generate the HttpRequest filename based on the selected client
 * @param client HTTP client to generate
 * @returns The `string` result.
 */
export const getHttpRequestName = (client: Config['client']): string => {
  switch (client.name) {
    case 'angular':
      return 'AngularHttpRequest'
    case 'axios':
      return 'AxiosHttpRequest'
    case 'fetch':
      return 'FetchHttpRequest'
    case 'node':
      return 'NodeHttpRequest'
    case 'xhr':
      return 'XHRHttpRequest'
    default:
      return ''
  }
}
