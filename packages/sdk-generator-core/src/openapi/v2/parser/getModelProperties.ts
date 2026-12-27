import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import { escapeName } from '../../../utils/core/escape'
import type { Model } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { getPattern } from '../../common/parser/getPattern'
import { getType } from '../../common/parser/type'
import type { GetModelFn } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/Model'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApi'
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApiSchema'

/**
 * Resolve model properties from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Model[]` result.
 */
export const getModelProperties = ({
  definition,
  getModel,
  openApi,
  options,
  types,
}: {
  /**
   * Definition retained by the openapi parsing contract.
   */
  definition: OpenApiSchema

  /**
   * Get model retained by the openapi parsing contract.
   */
  getModel: GetModelFn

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
}): Model[] => {
  const models: Model[] = []

  Object.entries(definition.properties ?? {}).forEach(
    ([propertyName, property]) => {
      const propertyRequired = Boolean(
        definition.required?.includes(propertyName),
      )
      if (property.$ref) {
        const model = getType({ options, type: property.$ref })
        models.push({
          $refs: [],
          base: model.base,
          description: property.description || null,
          enum: [],
          enums: [],
          exclusiveMaximum: property.exclusiveMaximum,
          exclusiveMinimum: property.exclusiveMinimum,
          export: 'reference',
          format: property.format,
          imports: model.imports,
          in: '',
          isDefinition: false,
          isNullable: property['x-nullable'] === true,
          isReadOnly: property.readOnly === true,
          isRequired: propertyRequired,
          link: null,
          maxItems: property.maxItems,
          maxLength: property.maxLength,
          maxProperties: property.maxProperties,
          maximum: property.maximum,
          minItems: property.minItems,
          minLength: property.minLength,
          minProperties: property.minProperties,
          minimum: property.minimum,
          multipleOf: property.multipleOf,
          name: escapeName(propertyName),
          pattern: getPattern(property.pattern),
          properties: [],
          template: model.template,
          type: model.type,
          uniqueItems: property.uniqueItems,
        })
      } else {
        const model = getModel({
          definition: property,
          openApi,
          options,
          types,
        })
        models.push({
          $refs: [],
          base: model.base,
          description: property.description || null,
          enum: model.enum,
          enums: model.enums,
          exclusiveMaximum: property.exclusiveMaximum,
          exclusiveMinimum: property.exclusiveMinimum,
          export: model.export,
          format: property.format,
          imports: model.imports,
          in: '',
          isDefinition: false,
          isNullable: property['x-nullable'] === true,
          isReadOnly: property.readOnly === true,
          isRequired: propertyRequired,
          link: model.link,
          maxItems: property.maxItems,
          maxLength: property.maxLength,
          maxProperties: property.maxProperties,
          maximum: property.maximum,
          minItems: property.minItems,
          minLength: property.minLength,
          minProperties: property.minProperties,
          minimum: property.minimum,
          multipleOf: property.multipleOf,
          name: escapeName(propertyName),
          pattern: getPattern(property.pattern),
          properties: model.properties,
          template: model.template,
          type: model.type,
          uniqueItems: property.uniqueItems,
        })
      }
    },
  )

  return models
}
