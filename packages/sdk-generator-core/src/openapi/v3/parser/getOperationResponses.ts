import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type { OperationResponse } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { getRef } from '../../common/parser/getRef'
import {
  parseResponseStatusCode,
  sorterByResponseStatusCode,
  tagResponseTypes,
} from '../../common/parser/operation'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiResponse } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiResponse'
import type { OpenApiResponses } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiResponses'
import { getOperationResponse } from './getOperationResponse'

/**
 * Resolve operation responses from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `OperationResponse[]` result.
 */
export const getOperationResponses = ({
  openApi,
  options,
  responses,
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
   * Responses retained by the openapi parsing contract.
   */
  responses: OpenApiResponses

  /**
   * Types retained by the openapi parsing contract.
   */
  types: Client['types']
}): OperationResponse[] => {
  let operationResponses: OperationResponse[] = []

  Object.entries(responses).forEach(([responseCode, responseOrReference]) => {
    const code = parseResponseStatusCode(responseCode)
    if (!code) {
      return
    }

    const response = getRef<OpenApiResponse>(openApi, responseOrReference)
    const operationResponse = getOperationResponse({
      code,
      openApi,
      options,
      response,
      types,
    })
    operationResponses = [...operationResponses, operationResponse]
  })

  operationResponses = tagResponseTypes(operationResponses)

  return operationResponses.sort(sorterByResponseStatusCode)
}
