import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type {
  Model,
  ModelComposition,
} from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import type { GetModelFn } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/Model'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApi'
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApiSchema'
import { mergeCompositionProperties } from '../../common/parser/compositionProperties'
import { getModelProperties } from './getModelProperties'
import { getRequiredPropertiesFromComposition } from './getRequiredPropertiesFromComposition'

/**
 * Resolve model composition from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `ModelComposition` result.
 */
export const getModelComposition = ({
  definition,
  definitions,
  getModel,
  openApi,
  options,
  type,
  types,
}: {
  /**
   * Open api retained by the openapi parsing contract.
   */
  openApi: OpenApi

  /**
   * Definition retained by the openapi parsing contract.
   */
  definition: OpenApiSchema

  /**
   * Definitions retained by the openapi parsing contract.
   */
  definitions: OpenApiSchema[]

  /**
   * Type retained by the openapi parsing contract.
   */
  type: 'one-of' | 'any-of' | 'all-of'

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
}): ModelComposition => {
  const composition: ModelComposition = {
    $refs: [],
    enums: [],
    export: type,
    imports: [],
    properties: [],
  }

  const membersRequired: Model[] = []
  const declared: Model[] = []

  definitions
    .map((definition) => getModel({ definition, openApi, options, types }))
    .filter((model) => {
      const hasProperties = model.properties.length
      const hasEnums = model.enums.length
      const isObject = model.type === 'unknown'
      const isEmpty = isObject && !hasProperties && !hasEnums
      return !isEmpty
    })
    .forEach((model) => {
      composition.imports.push(...model.imports)
      composition.enums.push(...model.enums)
      composition.properties.push(model)
    })

  if (definition.required) {
    const requiredProperties = getRequiredPropertiesFromComposition({
      definitions,
      getModel,
      openApi,
      options,
      required: definition.required,
      types,
    })
    requiredProperties.forEach((requiredProperty) => {
      composition.imports.push(...requiredProperty.imports)
      composition.enums.push(...requiredProperty.enums)
    })
    membersRequired.push(...requiredProperties)
  }

  if (definition.properties) {
    const modelProperties = getModelProperties({
      definition,
      getModel,
      openApi,
      options,
      types,
    })
    modelProperties.forEach((modelProperty) => {
      composition.imports.push(...modelProperty.imports)
      composition.enums.push(...modelProperty.enums)
      if (modelProperty.export === 'enum') {
        composition.enums.push(modelProperty)
      }
    })
    declared.push(...modelProperties)
  }

  const properties = mergeCompositionProperties({
    declared,
    export: 'all-of',
    required: membersRequired,
  })

  if (properties.length) {
    composition.properties.push({
      $refs: [],
      base: 'unknown',
      description: '',
      enum: [],
      enums: [],
      export: 'interface',
      imports: [],
      in: '',
      isDefinition: false,
      isNullable: false,
      isReadOnly: false,
      isRequired: false,
      link: null,
      name: 'properties',
      properties,
      template: null,
      type: 'unknown',
    })
  }

  return composition
}
