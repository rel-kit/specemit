import type { Composition } from './getModelComposition.types'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import type {
  Model,
  ModelComposition,
} from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import type { GetModelFn } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/Model'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'
import { mergeCompositionProperties } from '../../common/parser/compositionProperties'
import { getModelProperties } from './getModelProperties'
import { getRequiredPropertiesFromComposition } from './getRequiredPropertiesFromComposition'

/**
 * Find model composition for openapi parsing.
 * @param definition - Source contract definition whose constraints and references inform this result.
 * @returns The `Composition | undefined` result.
 */
export const findModelComposition = (
  definition: OpenApiSchema,
): Composition | undefined => {
  const compositions: ReadonlyArray<{
    /**
     * Definitions retained by the openapi parsing contract.
     */
    definitions: Composition['definitions'] | undefined

    /**
     * Type retained by the openapi parsing contract.
     */
    type: Composition['type']
  }> = [
    {
      definitions: definition.allOf,
      type: 'all-of',
    },
    {
      definitions: definition.anyOf,
      type: 'any-of',
    },
    {
      definitions: definition.oneOf,
      type: 'one-of',
    },
  ]
  return compositions.find(
    (composition) => composition.definitions?.length,
  ) as ReturnType<typeof findModelComposition>
}

/**
 * Resolve model composition from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `ModelComposition` result.
 */
export const getModelComposition = ({
  definition,
  definitions,
  getModel,
  model,
  openApi,
  options,
  type,
  types,
}: Composition &
  Pick<Client, 'types'> & {
    /**
     * Definition retained by the openapi parsing contract.
     */
    definition: OpenApiSchema

    /**
     * Get model retained by the openapi parsing contract.
     */
    getModel: GetModelFn

    /**
     * Model retained by the openapi parsing contract.
     */
    model: Model

    /**
     * Open api retained by the openapi parsing contract.
     */
    openApi: OpenApi

    /**
     * Options retained by the openapi parsing contract.
     */
    options: ParserOptions
  }): ModelComposition => {
  const composition: ModelComposition = {
    $refs: model.$refs,
    enums: model.enums,
    export: type,
    imports: model.imports,
    properties: model.properties,
  }

  let membersRequired: Model[] = []
  let declared: Model[] = []

  definitions
    .map((def) => {
      const modelFromDef = getModel({
        definition: def,
        openApi,
        options,
        parentDefinition: definition,
        types,
      })
      return modelFromDef
    })
    .forEach((model) => {
      composition.$refs = [...composition.$refs, ...model.$refs]
      composition.imports = [...composition.imports, ...model.imports]
      composition.enums = [...composition.enums, ...model.enums]
      composition.properties = [...composition.properties, model]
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
      composition.$refs = [...composition.$refs, ...requiredProperty.$refs]
      composition.imports = [
        ...composition.imports,
        ...requiredProperty.imports,
      ]
      composition.enums = [...composition.enums, ...requiredProperty.enums]
    })
    membersRequired = requiredProperties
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
      composition.$refs = [...composition.$refs, ...modelProperty.$refs]
      composition.imports = [...composition.imports, ...modelProperty.imports]
      composition.enums = [...composition.enums, ...modelProperty.enums]
      if (modelProperty.export === 'enum') {
        composition.enums = [...composition.enums, modelProperty]
      }
    })
    declared = modelProperties
  }

  const properties = mergeCompositionProperties({
    declared,
    export: type,
    required: membersRequired,
  })

  if (properties.length) {
    const foundComposition = findModelComposition(definition)
    if (foundComposition) {
      const propertiesProperty: Model = {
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
      }

      if (foundComposition.type === 'one-of') {
        composition.properties = [
          {
            ...composition,
            base: '',
            description: null,
            enum: [],
            in: '',
            isDefinition: false,
            isNullable: false,
            isReadOnly: false,
            isRequired: true,
            link: null,
            name: '',
            template: null,
            type: '',
          },
          propertiesProperty,
        ]
        composition.export = 'all-of'
      } else {
        composition.properties = [...composition.properties, propertiesProperty]
      }
    }
  }

  return composition
}
