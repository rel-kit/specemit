import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type { OperationParameter } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { getType } from '../../common/parser/type'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiRequestBody } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiRequestBody'
import { getModel } from './getModel'
import { getRequestContent } from './getRequestContent'

/**
 * Resolve operation request body from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `OperationParameter` result.
 */
export const getOperationRequestBody = ({
  body,
  openApi,
  options,
  types,
}: {
  /**
   * Body retained by the openapi parsing contract.
   */
  body: OpenApiRequestBody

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
}): OperationParameter => {
  const name = body['x-body-name'] ?? 'requestBody'

  const requestBody: OperationParameter = {
    $refs: [],
    base: 'unknown',
    default: undefined,
    description: body.description || null,
    enum: [],
    enums: [],
    export: 'interface',
    imports: [],
    in: 'body',
    isDefinition: false,
    isNullable: body.nullable === true,
    isReadOnly: false,
    isRequired: body.required === true,
    link: null,
    mediaType: null,
    name,
    prop: name,
    properties: [],
    template: null,
    type: 'unknown',
  }

  if (body.content) {
    const content = getRequestContent(openApi, body.content)
    if (content) {
      requestBody.mediaType = content.mediaType
      switch (requestBody.mediaType) {
        case 'application/x-www-form-urlencoded':
        case 'multipart/form-data':
          requestBody.in = 'formData'
          requestBody.name = 'formData'
          requestBody.prop = 'formData'
          break
      }
      if (content.schema.$ref) {
        const model = getType({ options, type: content.schema.$ref })
        requestBody.export = 'reference'
        requestBody.type = model.type
        requestBody.base = model.base
        requestBody.template = model.template
        requestBody.$refs = [...requestBody.$refs, ...model.$refs]
        requestBody.imports = [...requestBody.imports, ...model.imports]
        return requestBody
      } else {
        const model = getModel({
          definition: content.schema,
          openApi,
          options,
          types,
        })
        requestBody.export = model.export
        requestBody.type = model.type
        requestBody.base = model.base
        requestBody.template = model.template
        requestBody.link = model.link
        requestBody.additionalProperties = model.additionalProperties
        requestBody.isReadOnly = model.isReadOnly
        requestBody.isRequired = requestBody.isRequired || model.isRequired
        requestBody.isNullable = requestBody.isNullable || model.isNullable
        requestBody.format = model.format
        requestBody.maximum = model.maximum
        requestBody.exclusiveMaximum = model.exclusiveMaximum
        requestBody.minimum = model.minimum
        requestBody.exclusiveMinimum = model.exclusiveMinimum
        requestBody.multipleOf = model.multipleOf
        requestBody.maxLength = model.maxLength
        requestBody.minLength = model.minLength
        requestBody.maxItems = model.maxItems
        requestBody.minItems = model.minItems
        requestBody.uniqueItems = model.uniqueItems
        requestBody.maxProperties = model.maxProperties
        requestBody.minProperties = model.minProperties
        // `getModel` already escaped the pattern once; a second pass would make `\\d` match a backslash.
        requestBody.pattern = model.pattern
        requestBody.$refs = [...requestBody.$refs, ...model.$refs]
        requestBody.imports = [...requestBody.imports, ...model.imports]
        requestBody.enum.push(...model.enum)
        requestBody.enums.push(...model.enums)
        requestBody.properties.push(...model.properties)
        return requestBody
      }
    }
  }

  return requestBody
}
