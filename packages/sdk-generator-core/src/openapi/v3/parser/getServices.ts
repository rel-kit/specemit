import {
  locateParseFailure,
  pointerSegment,
} from '../../common/parser/parseLocation'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import {
  operationOwnerTags,
  withOperationSource,
} from '../../common/parser/operationOwnerTag'
import type {
  Operation,
  Service,
} from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import { getOperationParameters } from './getOperationParameters'
import { getOperation } from './operation'

/**
 * Allowed service methods used by openapi parsing.
 */
const allowedServiceMethods = [
  'connect',
  'delete',
  'get',
  'head',
  'options',
  'patch',
  'post',
  'put',
  'trace',
] as const

/**
 * Resolve new service from the supplied openapi parsing inputs.
 * @param operation - Operation identity or model selected by the owning workflow.
 * @returns The `Service` result.
 */
const getNewService = (operation: Operation): Service => ({
  $refs: [],
  imports: [],
  name: operation.service,
  operations: [],
})

/**
 * Normalize service inclusion, names and response behavior with legacy defaults.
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

  for (const url in openApi.paths) {
    const path = openApi.paths[url]
    if (!path) {
      continue
    }
    const location = `/paths/${pointerSegment(url)}`
    const pathParameters = locateParseFailure(`${location}/parameters`, () =>
      getOperationParameters({
        openApi,
        options,
        parameters: path.parameters ?? [],
        types,
      }),
    )

    for (const key in path) {
      const method = key as Lowercase<Operation['method']>
      if (allowedServiceMethods.includes(method)) {
        const op = path[method]!
        const tags = operationOwnerTags(op.tags)
        tags.forEach((tag) => {
          const operation = withOperationSource(
            locateParseFailure(`${location}/${method}`, () =>
              getOperation({
                method,
                op,
                openApi,
                options,
                pathParams: pathParameters,
                tag,
                types,
                url,
              }),
            ),
            op.tags,
            documentIndex,
          )
          documentIndex += 1
          const service =
            services.get(operation.service) || getNewService(operation)
          service.$refs = [...service.$refs, ...operation.$refs]
          service.imports = [...service.imports, ...operation.imports]
          service.operations = [...service.operations, operation]
          services.set(operation.service, service)
        })
      }
    }
  }

  return Array.from(services.values())
}
