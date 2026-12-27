import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type { Model } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { getRef } from '../../common/parser/getRef'
import { getType } from '../../common/parser/type'
import type { GetModelFn } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/Model'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'

/**
 * Resolve required properties from composition from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Model[]` result.
 */
export const getRequiredPropertiesFromComposition = ({
  definitions,
  getModel,
  openApi,
  options,
  required,
  types,
}: {
  /**
   * Open api retained by the openapi parsing contract.
   */
  openApi: OpenApi

  /**
   * Required retained by the openapi parsing contract.
   */
  required: string[]

  /**
   * Definitions retained by the openapi parsing contract.
   */
  definitions: OpenApiSchema[]

  /**
   * Get model retained by the openapi parsing contract.
   */
  getModel: GetModelFn

  /**
   * Options retained by the openapi parsing contract.
   */
  options: ParserOptions

  /**
   * Types retained by the openapi parsing contract.
   */
  types: Client['types']
}): Model[] => {
  /**
   * Required properties for openapi parsing.
   */
  const requiredProperties = definitions
    .reduce((properties, definition) => {
      if (definition.$ref) {
        const type = getType({ options, type: definition.$ref })
        // avoid circular references if two refs reference each other
        // if (types[type.base] && types[type.base].$ref === definition.$ref) {
        //   const schema = getRef<OpenApiSchema>(openApi, definition);
        //   return [...properties]
        // }

        const meta = {
          $ref: definition.$ref,
          name: type.base,
        }
        types[type.base] = meta
        const schema = getRef<OpenApiSchema>(openApi, definition)
        return [
          ...properties,
          ...getModel({
            definition: schema,
            meta,
            openApi,
            options,
            types,
          }).properties,
        ]
      }

      return [
        ...properties,
        ...getModel({
          definition,
          openApi,
          options,
          parentDefinition: definition,
          types,
        }).properties,
      ]
    }, [] as Model[])
    .filter(
      (property) => !property.isRequired && required.includes(property.name),
    )
    .map((property) => ({
      ...property,
      isRequired: true,
    }))
  return requiredProperties
}
