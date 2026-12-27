import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type {
  Operation,
  OperationParameter,
  OperationParameters,
} from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import {
  getOperationName,
  getOperationResponseHeader,
} from '../../common/parser/operation'
import { getPathParameterNames } from '../../common/parser/pathParameters'
import { getServiceName } from '../../common/parser/service'
import { toSortedByRequired } from '../../common/parser/sort'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApi'
import type { OpenApiOperation } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApiOperation'
import { getOperationParameters } from './getOperationParameters'
import { getOperationResponses } from './getOperationResponses'

/**
 * Resolve missing path parameters from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `OperationParameters` result.
 */
const getMissingPathParameters = ({
  openApi,
  options,
  parameters,
  types,
  url,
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
  parameters: OperationParameter[]

  /**
   * Types retained by the openapi parsing contract.
   */
  types: Client['types']

  /**
   * Url retained by the openapi parsing contract.
   */
  url: string
}): OperationParameters => {
  const existingPathNames = new Set(
    parameters
      .filter((parameter) => parameter.in === 'path')
      .map((parameter) => parameter.prop),
  )

  /**
   * Missing path parameters for openapi parsing.
   */
  const missingPathParameters = getPathParameterNames(url)
    .filter((name) => !existingPathNames.has(name))
    .map((name) => ({
      in: 'path' as const,
      name,
      required: true,
      type: 'string' as const,
    }))

  return getOperationParameters({
    openApi,
    options,
    parameters: missingPathParameters,
    types,
  })
}

/**
 * Resolve operation from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Operation` result.
 */
export const getOperation = ({
  method,
  op,
  openApi,
  options,
  pathParams,
  tag,
  types,
  url,
}: {
  /**
   * Open api retained by the openapi parsing contract.
   */
  openApi: OpenApi

  /**
   * Url retained by the openapi parsing contract.
   */
  url: string

  /**
   * Method retained by the openapi parsing contract.
   */
  method: Lowercase<Operation['method']>

  /**
   * Tag retained by the openapi parsing contract.
   */
  tag: string

  /**
   * Op retained by the openapi parsing contract.
   */
  op: OpenApiOperation

  /**
   * Options retained by the openapi parsing contract.
   */
  options: ParserOptions

  /**
   * Path params retained by the openapi parsing contract.
   */
  pathParams: OperationParameters

  /**
   * Types retained by the openapi parsing contract.
   */
  types: Client['types']
}): Operation => {
  const serviceName = getServiceName(tag)
  const name = getOperationName(url, method, op.operationId, options)

  // Create a new operation object for this method.
  const operation: Operation = {
    $refs: [],
    deprecated: op.deprecated === true,
    description: op.description || null,
    id: op.operationId || null,
    imports: [],
    method: method.toUpperCase() as Operation['method'],
    name,
    parameters: [...pathParams.parameters],
    parametersBody: pathParams.parametersBody,
    parametersCookie: [...pathParams.parametersCookie],
    parametersForm: [...pathParams.parametersForm],
    parametersHeader: [...pathParams.parametersHeader],
    parametersPath: [...pathParams.parametersPath],
    parametersQuery: [...pathParams.parametersQuery],
    path: url,
    responseHeader: null,
    responses: [],
    service: serviceName,
    summary: op.summary || null,
  }

  // Parse the operation parameters (path, query, body, etc).
  if (op.parameters) {
    const parameters = getOperationParameters({
      openApi,
      options,
      parameters: op.parameters,
      types,
    })
    operation.imports = [...operation.imports, ...parameters.imports]
    operation.parameters = [...operation.parameters, ...parameters.parameters]
    operation.parametersPath = [
      ...operation.parametersPath,
      ...parameters.parametersPath,
    ]
    operation.parametersQuery = [
      ...operation.parametersQuery,
      ...parameters.parametersQuery,
    ]
    operation.parametersForm = [
      ...operation.parametersForm,
      ...parameters.parametersForm,
    ]
    operation.parametersHeader = [
      ...operation.parametersHeader,
      ...parameters.parametersHeader,
    ]
    operation.parametersCookie = [
      ...operation.parametersCookie,
      ...parameters.parametersCookie,
    ]
    operation.parametersBody = parameters.parametersBody
  }

  // Parse the operation responses.
  if (op.responses) {
    operation.responses = getOperationResponses({
      openApi,
      options,
      responses: op.responses,
      types,
    })

    /**
     * Success responses for openapi parsing.
     */
    const successResponses = operation.responses.filter((response) =>
      response.responseTypes.includes('success'),
    )

    operation.responseHeader = getOperationResponseHeader(successResponses)

    operation.responses.forEach((response) => {
      operation.$refs = [...operation.$refs, ...response.$refs]
      operation.imports = [...operation.imports, ...response.imports]
    })
  }

  const missingPathParameters = getMissingPathParameters({
    openApi,
    options,
    parameters: operation.parametersPath,
    types,
    url,
  })
  operation.imports = [...operation.imports, ...missingPathParameters.imports]
  operation.parameters = [
    ...operation.parameters,
    ...missingPathParameters.parameters,
  ]
  operation.parametersPath = [
    ...operation.parametersPath,
    ...missingPathParameters.parametersPath,
  ]

  operation.parameters = toSortedByRequired(operation.parameters)

  return operation
}
