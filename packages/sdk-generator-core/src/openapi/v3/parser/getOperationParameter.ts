import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import { isStandaloneClient } from '@specemit/sdk-generator-shared/utils/core/config'
import { refParametersPartial } from '../../../utils/core/const'
import { enumMeta } from '../../../utils/core/enum'
import type { OperationParameter } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { getDefault } from '../../common/parser/getDefault'
import { getRef } from '../../common/parser/getRef'
import { getType, transformTypeKeyName } from '../../common/parser/type'
import { declaredMcpInputName } from '@specemit/sdk-generator-shared/generator/artifact-workflows/mcp-input-names'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiParameter } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiParameter'
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'
import { getModel } from './getModel'
import { isDefinitionNullable } from './inferType'
import { getParameterSchema } from './parameter'

/**
 * Resolve operation parameter from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `OperationParameter` result.
 */
export const getOperationParameter = ({
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  debug,
  openApi,
  options,
  parameter,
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
   * Parameter retained by the openapi parsing contract.
   */
  parameter: OpenApiParameter

  /**
   * Types retained by the openapi parsing contract.
   */
  types: Client['types']
}): OperationParameter => {
  let operationParameter: OperationParameter = {
    $refs: [],
    base: 'unknown',
    deprecated: parameter.deprecated === true,
    description: parameter.description || null,
    enum: [],
    enums: [],
    export: 'interface',
    imports: [],
    in: parameter.in,
    isDefinition: false,
    isNullable: isDefinitionNullable(parameter),
    isReadOnly: false,
    isRequired: parameter.required === true,
    link: null,
    mediaType: null,
    // MCP generation records a disambiguated input name; the wire name stays in `prop`.
    name:
      declaredMcpInputName({ ...parameter }) ??
      (isStandaloneClient(options.client)
        ? parameter.name
        : transformTypeKeyName(parameter.name, options)),
    prop: parameter.name,
    properties: [],
    template: null,
    type: 'unknown',
  }

  if (parameter.$ref) {
    const definitionRef = getType({ options, type: parameter.$ref })
    operationParameter.export = 'reference'
    operationParameter.type = definitionRef.type
    operationParameter.base = definitionRef.base
    operationParameter.template = definitionRef.template
    operationParameter.$refs = [
      ...operationParameter.$refs,
      ...definitionRef.$refs,
    ]
    operationParameter.imports = [
      ...operationParameter.imports,
      ...definitionRef.imports,
    ]
    return operationParameter
  }

  let schema = getParameterSchema(parameter)
  if (schema) {
    if (schema.$ref?.startsWith(refParametersPartial)) {
      schema = getRef<OpenApiSchema>(openApi, schema)
    }

    if (schema.$ref) {
      const model = getType({ options, type: schema.$ref })
      operationParameter.export = 'reference'
      operationParameter.type = model.type
      operationParameter.base = model.base
      operationParameter.template = model.template
      operationParameter.$refs = [...operationParameter.$refs, ...model.$refs]
      operationParameter.imports = [
        ...operationParameter.imports,
        ...model.imports,
      ]
      operationParameter.default = getDefault(schema)
      return operationParameter
    }

    const model = getModel({ definition: schema, openApi, options, types })
    operationParameter = {
      ...operationParameter,
      $refs: [...operationParameter.$refs, ...model.$refs],
      additionalProperties: model.additionalProperties,
      base: model.base,
      enum: [...operationParameter.enum, ...model.enum],
      enums: [...operationParameter.enums, ...model.enums],
      exclusiveMaximum: model.exclusiveMaximum,
      exclusiveMinimum: model.exclusiveMinimum,
      export: model.export,
      format: model.format,
      imports: [...operationParameter.imports, ...model.imports],
      isNullable: operationParameter.isNullable || model.isNullable,
      isReadOnly: model.isReadOnly,
      isRequired: operationParameter.isRequired || model.isRequired,
      link: model.link,
      maxItems: model.maxItems,
      maxLength: model.maxLength,
      maxProperties: model.maxProperties,
      maximum: model.maximum,
      minItems: model.minItems,
      minLength: model.minLength,
      minProperties: model.minProperties,
      minimum: model.minimum,
      multipleOf: model.multipleOf,
      // `getModel` already escaped the pattern once; a second pass would make `\\d` match a backslash.
      pattern: model.pattern,
      properties: [...operationParameter.properties, ...model.properties],
      template: model.template,
      type: model.type,
      uniqueItems: model.uniqueItems,
    }
    if (
      (operationParameter.enum.length || operationParameter.enums.length) &&
      !operationParameter.meta
    ) {
      operationParameter.meta = enumMeta(operationParameter)
    }
    operationParameter.default = model.default
    return operationParameter
  }

  return operationParameter
}
