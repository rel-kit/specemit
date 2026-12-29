import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type { OperationResponse } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { getRef } from '../../common/parser/getRef'
import { getType } from '../../common/parser/type'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApi'
import type { OpenApiResponse } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApiResponse'
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApiSchema'
import { getModel } from './getModel'

/**
 * Resolve operation response from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `OperationResponse` result.
 */
export const getOperationResponse = ({
  code,
  openApi,
  options,
  response,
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
   * Response retained by the openapi parsing contract.
   */
  response: OpenApiResponse

  /**
   * Code retained by the openapi parsing contract.
   */
  code: OperationResponse['code']

  /**
   * Types retained by the openapi parsing contract.
   */
  types: Client['types']
}): OperationResponse => {
  const operationResponse: OperationResponse = {
    $refs: [],
    base: code !== 204 ? 'unknown' : 'void',
    code,
    description: response.description || null,
    enum: [],
    enums: [],
    export: 'generic',
    imports: [],
    in: 'response',
    isDefinition: false,
    isNullable: false,
    isReadOnly: false,
    isRequired: false,
    link: null,
    mediaType: null,
    name: '',
    properties: [],
    responseTypes: [],
    template: null,
    type: code !== 204 ? 'unknown' : 'void',
  }

  let schema = response.schema
  if (schema) {
    if (schema.$ref?.startsWith('#/responses/')) {
      schema = getRef<OpenApiSchema>(openApi, schema)
    }

    if (schema.$ref) {
      const model = getType({ options, type: schema.$ref })
      operationResponse.export = 'reference'
      operationResponse.type = model.type
      operationResponse.base = model.base
      operationResponse.template = model.template
      operationResponse.imports = [
        ...operationResponse.imports,
        ...model.imports,
      ]
      return operationResponse
    }

    const model = getModel({ definition: schema, openApi, options, types })
    operationResponse.export = model.export
    operationResponse.type = model.type
    operationResponse.base = model.base
    operationResponse.template = model.template
    operationResponse.link = model.link
    operationResponse.isReadOnly = model.isReadOnly
    operationResponse.isRequired = model.isRequired
    operationResponse.isNullable = model.isNullable
    operationResponse.format = model.format
    operationResponse.maximum = model.maximum
    operationResponse.exclusiveMaximum = model.exclusiveMaximum
    operationResponse.minimum = model.minimum
    operationResponse.exclusiveMinimum = model.exclusiveMinimum
    operationResponse.multipleOf = model.multipleOf
    operationResponse.maxLength = model.maxLength
    operationResponse.minLength = model.minLength
    operationResponse.maxItems = model.maxItems
    operationResponse.minItems = model.minItems
    operationResponse.uniqueItems = model.uniqueItems
    operationResponse.maxProperties = model.maxProperties
    operationResponse.minProperties = model.minProperties
    // `getModel` already escaped the pattern once; a second pass would make `\\d` match a backslash.
    operationResponse.pattern = model.pattern
    operationResponse.imports = [...operationResponse.imports, ...model.imports]
    operationResponse.enum = [...operationResponse.enum, ...model.enum]
    operationResponse.enums = [...operationResponse.enums, ...model.enums]
    operationResponse.properties = [
      ...operationResponse.properties,
      ...model.properties,
    ]
    return operationResponse
  }

  // We support basic properties from response headers, since both
  // fetch and XHR client just support string types.
  if (response.headers) {
    for (const name in response.headers) {
      operationResponse.in = 'header'
      operationResponse.name = name
      operationResponse.type = 'string'
      operationResponse.base = 'string'
      return operationResponse
    }
  }

  return operationResponse
}
