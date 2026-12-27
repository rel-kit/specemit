import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type {
  Operation,
  OperationParameter,
  OperationParameters,
} from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { getRef } from '../../common/parser/getRef'
import {
  getOperationName,
  getOperationResponseHeader,
} from '../../common/parser/operation'
import { getPathParameterNames } from '../../common/parser/pathParameters'
import { getServiceName } from '../../common/parser/service'
import { toSortedByRequired } from '../../common/parser/sort'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiOperation } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiOperation'
import type { OpenApiRequestBody } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiRequestBody'
import { getOperationParameters } from './getOperationParameters'
import { getOperationRequestBody } from './getOperationRequestBody'
import { getOperationResponses } from './getOperationResponses'

// add global path parameters, skip duplicate names
/**
 * Merge parameters for openapi parsing.
 * @param opParams - Operation-local parameter declarations.
 * @param globalParams - Shared parameter declarations used to resolve references.
 * @returns The `OperationParameter[]` result.
 */
const mergeParameters = (
  opParams: OperationParameter[],
  globalParams: OperationParameter[],
): OperationParameter[] => {
  let mergedParameters = [...opParams]
  let pendingParameters = [...globalParams]
  while (pendingParameters.length > 0) {
    const pendingParam = pendingParameters[0]
    if (!pendingParam) {
      break
    }
    pendingParameters = pendingParameters.slice(1)

    /**
     * Can merge for openapi parsing.
     */
    const canMerge = mergedParameters.every(
      (param) =>
        param.in !== pendingParam.in || param.name !== pendingParam.name,
    )
    if (canMerge) {
      mergedParameters = [...mergedParameters, pendingParam]
    }
  }
  return mergedParameters
}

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
      example: `${name}_example`,
      in: 'path' as const,
      name,
      required: true,
      schema: {
        type: 'string',
      },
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
   * Method retained by the openapi parsing contract.
   */
  method: Lowercase<Operation['method']>

  /**
   * Op retained by the openapi parsing contract.
   */
  op: OpenApiOperation

  /**
   * Open api retained by the openapi parsing contract.
   */
  openApi: OpenApi

  /**
   * Options retained by the openapi parsing contract.
   */
  options: ParserOptions

  /**
   * Path params retained by the openapi parsing contract.
   */
  pathParams: OperationParameters

  /**
   * Tag retained by the openapi parsing contract.
   */
  tag: string

  /**
   * Types retained by the openapi parsing contract.
   */
  types: Client['types']

  /**
   * Url retained by the openapi parsing contract.
   */
  url: string
}): Operation => {
  const service = getServiceName(tag)
  const name = getOperationName(url, method, op.operationId, options)

  const operation: Operation = {
    $refs: [],
    deprecated: Boolean(op.deprecated),
    description: op.description || null,
    id: op.operationId || null,
    imports: [],
    method: method.toUpperCase() as Operation['method'],
    name,
    parameters: [],
    parametersBody: pathParams.parametersBody,
    parametersCookie: [],
    parametersForm: [],
    parametersHeader: [],
    parametersPath: [],
    parametersQuery: [],
    path: url,
    responseHeader: null,
    responses: [],
    service,
    summary: op.summary || null,
  }

  if (op.parameters) {
    const parameters = getOperationParameters({
      openApi,
      options,
      parameters: op.parameters,
      types,
    })
    operation.$refs = [...operation.$refs, ...parameters.$refs]
    operation.imports = [...operation.imports, ...parameters.imports]
    operation.parameters = [...operation.parameters, ...parameters.parameters]
    operation.parametersBody = parameters.parametersBody
    operation.parametersCookie = [
      ...operation.parametersCookie,
      ...parameters.parametersCookie,
    ]
    operation.parametersForm = [
      ...operation.parametersForm,
      ...parameters.parametersForm,
    ]
    operation.parametersHeader = [
      ...operation.parametersHeader,
      ...parameters.parametersHeader,
    ]
    operation.parametersPath = [
      ...operation.parametersPath,
      ...parameters.parametersPath,
    ]
    operation.parametersQuery = [
      ...operation.parametersQuery,
      ...parameters.parametersQuery,
    ]
  }

  if (op.requestBody) {
    const requestBodyDef = getRef<OpenApiRequestBody>(openApi, op.requestBody)
    const requestBody = getOperationRequestBody({
      body: requestBodyDef,
      openApi,
      options,
      types,
    })
    operation.$refs = [...operation.$refs, ...requestBody.$refs]
    operation.imports = [...operation.imports, ...requestBody.imports]
    operation.parameters = [...operation.parameters, requestBody]
    operation.parametersBody = requestBody
  }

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

  operation.parameters = mergeParameters(
    operation.parameters,
    pathParams.parameters,
  )
  operation.parametersCookie = mergeParameters(
    operation.parametersCookie,
    pathParams.parametersCookie,
  )
  operation.parametersForm = mergeParameters(
    operation.parametersForm,
    pathParams.parametersForm,
  )
  operation.parametersHeader = mergeParameters(
    operation.parametersHeader,
    pathParams.parametersHeader,
  )
  operation.parametersPath = mergeParameters(
    operation.parametersPath,
    pathParams.parametersPath,
  )
  operation.parametersQuery = mergeParameters(
    operation.parametersQuery,
    pathParams.parametersQuery,
  )

  const missingPathParameters = getMissingPathParameters({
    openApi,
    options,
    parameters: operation.parametersPath,
    types,
    url,
  })
  operation.$refs = [...operation.$refs, ...missingPathParameters.$refs]
  operation.imports = [...operation.imports, ...missingPathParameters.imports]
  operation.parameters = [
    ...operation.parameters,
    ...missingPathParameters.parameters,
  ]
  operation.parametersPath = [
    ...operation.parametersPath,
    ...missingPathParameters.parametersPath,
  ]

  // Sort by required
  operation.parameters = toSortedByRequired(operation.parameters)

  return operation
}
