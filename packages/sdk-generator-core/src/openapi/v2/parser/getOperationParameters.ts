import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type { OperationParameters } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { getRef } from '../../common/parser/getRef'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApi'
import type { OpenApiParameter } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApiParameter'
import { getOperationParameter } from './getOperationParameter'

/**
 * Resolve operation parameters from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `OperationParameters` result.
 */
export const getOperationParameters = ({
  openApi,
  options,
  parameters,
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
    parametersQuery: [],
  }

  // Iterate over the parameters
  parameters.forEach((parameterOrReference) => {
    const parameterDef = getRef<OpenApiParameter>(openApi, parameterOrReference)
    const parameter = getOperationParameter({
      openApi,
      options,
      parameter: parameterDef,
      types,
    })

    // We ignore the "api-version" param, since we do not want to add this
    // as the first / default parameter for each of the service calls.
    if (parameter.prop !== 'api-version') {
      switch (parameter.in) {
        case 'path':
          operationParameters.parametersPath.push(parameter)
          operationParameters.parameters.push(parameter)
          operationParameters.imports.push(...parameter.imports)
          break

        case 'query':
          operationParameters.parametersQuery.push(parameter)
          operationParameters.parameters.push(parameter)
          operationParameters.imports.push(...parameter.imports)
          break

        case 'header':
          operationParameters.parametersHeader.push(parameter)
          operationParameters.parameters.push(parameter)
          operationParameters.imports.push(...parameter.imports)
          break

        case 'formData':
          operationParameters.parametersForm.push(parameter)
          operationParameters.parameters.push(parameter)
          operationParameters.imports.push(...parameter.imports)
          break

        case 'body':
          operationParameters.parametersBody = parameter
          operationParameters.parameters.push(parameter)
          operationParameters.imports.push(...parameter.imports)
          break
      }
    }
  })
  return operationParameters
}
