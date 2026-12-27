import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type { OperationParameters } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { getRef } from '../../common/parser/getRef'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiParameter } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiParameter'
import { getOperationParameter } from './getOperationParameter'

/**
 * Allowed in used by openapi parsing.
 */
const allowedIn = ['cookie', 'formData', 'header', 'path', 'query'] as const

/**
 * Resolve operation parameters from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `OperationParameters` result.
 */
export const getOperationParameters = ({
  debug,
  openApi,
  options,
  parameters,
  types,
}: {
  /**
   * Enable diagnostic generation context under the invocation logger configuration.
   */
  debug?: boolean | undefined

  /**
   * Open api retained by the openapi parsing contract.
   */
  openApi: OpenApi

  /**
   * Options retained by the openapi parsing contract.
   */
  options: ParserOptions

  /**
   * Parameters retained by the openapi parsing contract.
   */
  parameters: OpenApiParameter[]

  /**
   * Types retained by the openapi parsing contract.
   */
  types: Client['types']
}): OperationParameters => {
  const operationParameters: OperationParameters = {
    $refs: [],
    imports: [],
    parameters: [],
    parametersBody: null,
    parametersCookie: [],
    parametersForm: [],
    parametersHeader: [],
    parametersPath: [],
    parametersQuery: [], // Not used in v3 -> @see requestBody
  }

  parameters.forEach((parameterOrReference) => {
    const parameterDef = getRef<OpenApiParameter>(openApi, parameterOrReference)
    const parameter = getOperationParameter({
      debug,
      openApi,
      options,
      parameter: parameterDef,
      types,
    })

    // ignore the "api-version" param since we do not want to add it
    // as the first/default parameter for each of the service calls
    if (
      parameter.prop === 'api-version' ||
      !allowedIn.includes(parameterDef.in)
    ) {
      return
    }

    switch (parameterDef.in) {
      case 'cookie':
        operationParameters.parametersCookie = [
          ...operationParameters.parametersCookie,
          parameter,
        ]
        break
      case 'formData':
        operationParameters.parametersForm = [
          ...operationParameters.parametersForm,
          parameter,
        ]
        break
      case 'header':
        operationParameters.parametersHeader = [
          ...operationParameters.parametersHeader,
          parameter,
        ]
        break
      case 'path':
        operationParameters.parametersPath = [
          ...operationParameters.parametersPath,
          parameter,
        ]
        break
      case 'query':
        operationParameters.parametersQuery = [
          ...operationParameters.parametersQuery,
          parameter,
        ]
        break
    }

    operationParameters.$refs = [
      ...operationParameters.$refs,
      ...parameter.$refs,
    ]
    operationParameters.imports = [
      ...operationParameters.imports,
      ...parameter.imports,
    ]
    operationParameters.parameters = [
      ...operationParameters.parameters,
      parameter,
    ]
  })

  return operationParameters
}
