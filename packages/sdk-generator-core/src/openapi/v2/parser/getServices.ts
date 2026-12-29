import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import {
  operationOwnerTags,
  withOperationSource,
} from '../../common/parser/operationOwnerTag'
import type { Service } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApi'
import { getOperation } from './getOperation'
import { getOperationParameters } from './getOperationParameters'

/**
 * Get the OpenAPI services
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Service[]` result.
 */
export const getServices = ({
  openApi,
  options,
  types,
}: {
  /**
   * Open api retained by the openapi parsing contract.
   */
  openApi: OpenApi

  /**
   * Options retained by the openapi parsing contract.
   */
  options: ParserOptions

  /**
   * Types retained by the openapi parsing contract.
   */
  types: Client['types']
}): Service[] => {
  const services = new Map<string, Service>()
  let documentIndex = 0

  Object.entries(openApi.paths).forEach(([url, path]) => {
    // Grab path and parse any global path parameters
    const pathParams = getOperationParameters({
      openApi,
      options,
      parameters: path.parameters || [],
      types,
    })

    Object.keys(path).forEach((method) => {
      // Parse all the methods for this path
      switch (method) {
        case 'get':
        case 'put':
        case 'post':
        case 'delete':
        case 'options':
        case 'head':
        case 'patch': {
          // Each method contains an OpenAPI operation, we parse the operation
          const op = path[method]!
          const tags = operationOwnerTags(op.tags)
          tags.forEach((tag) => {
            const operation = withOperationSource(
              getOperation({
                method,
                op,
                openApi,
                options,
                pathParams,
                tag,
                types,
                url,
              }),
              op.tags,
              documentIndex,
            )
            documentIndex += 1

            // If we have already declared a service, then we should fetch that and
            // append the new method to it. Otherwise we should create a new service object.
            const service: Service = services.get(operation.service) || {
              $refs: [],
              imports: [],
              name: operation.service,
              operations: [],
            }

            // Push the operation in the service
            service.operations.push(operation)
            service.imports.push(...operation.imports)
            services.set(operation.service, service)
          })
          break
        }
      }
    })
  })

  return Array.from(services.values())
}
