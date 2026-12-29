import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import { escapeName } from '../../../utils/core/escape'
import { unique } from '../../../utils/core/unique'
import type { Model } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import { getDefault } from '../../common/parser/getDefault'
import { getPattern } from '../../common/parser/getPattern'
import { getType } from '../../common/parser/type'
import type { GetModelFn } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/Model'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'
import { findOneOfParentDiscriminator, mapPropertyValue } from './discriminator'
import { isDefinitionNullable } from './inferType'
import { referencedIndexSignature } from './referencedIndexSignature'

/**
 * Normalize property schema according to the openapi parsing contract.
 * @param property - Selected schema or parsed model property.
 * @returns The `OpenApiSchema` result.
 */
const normalizePropertySchema = (
  property: OpenApiSchema | null,
): OpenApiSchema => property ?? { nullable: true }

/**
 * Resolve additional properties model from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Model` result.
 */
export const getAdditionalPropertiesModel = ({
  definition,
  getModel,
  model,
  openApi,
  options,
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
   * Get model retained by the openapi parsing contract.
   */
  getModel: GetModelFn

  /**
   * Model retained by the openapi parsing contract.
   */
  model: Model

  /**
   * Options retained by the openapi parsing contract.
   */
  options: ParserOptions

  /**
   * Types retained by the openapi parsing contract.
   */
  types: Client['types']
}): Model => {
  const ap =
    typeof definition.additionalProperties === 'object'
      ? definition.additionalProperties
      : {}
  const apModel = getModel({
    definition: ap,
    openApi,
    options,
    parentDefinition: definition,
    types,
  })

  // Declared properties stay: only the undeclared keys follow the reference.
  if (ap.$ref && Object.keys(definition.properties ?? {}).length > 0)
    return referencedIndexSignature(model, apModel, ap.$ref)

  if (ap.$ref) {
    const apType = getType({ options, type: ap.$ref })
    model.base = apType.base
    model.default = getDefault(definition, model)
    model.export = 'dictionary'
    model.imports.push(...apType.imports)
    // Recorded so the validator checks each value against the component.
    model.$refs = [...model.$refs, decodeURIComponent(ap.$ref)]
    model.template = apType.template
    model.type = apType.type
    return model
  }

  if (definition.additionalProperties && definition.properties) {
    // The index-signature model below is reshaped for the TypeScript type;
    // validators read this untouched copy of the declared value schema.
    if (typeof definition.additionalProperties === 'object')
      model.additionalProperties = { ...apModel }
    const additionalPropertiesType =
      typeof definition.additionalProperties === 'object' &&
      definition.additionalProperties.type &&
      !Array.isArray(definition.additionalProperties.type)
        ? // `integer` is a schema type name, not a TypeScript one.
          definition.additionalProperties.type.replace(/^integer$/, 'number')
        : apModel.base
    const additionalProperties = [
      additionalPropertiesType,
      ...model.properties.map((property) => property.base),
    ]
    apModel.base = additionalProperties.filter(unique).join(' | ')
    apModel.default = getDefault(definition, model)
    apModel.export = 'generic'
    apModel.isRequired = definition.additionalProperties === true
    apModel.name = '[key: string]'
    return apModel
  }

  if (definition.additionalProperties === false)
    model.additionalProperties = false
  model.base = apModel.base
  model.default = getDefault(definition, model)
  model.export = 'dictionary'
  model.imports.push(...apModel.imports)
  model.link = apModel
  model.template = apModel.template
  model.type = apModel.type
  return model
}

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
  parent,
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
   * Parent retained by the openapi parsing contract.
   */
  parent?: Model

  /**
   * Types retained by the openapi parsing contract.
   */
  types: Client['types']
}): Model[] => {
  let models: Model[] = []
  const discriminator = findOneOfParentDiscriminator(openApi, parent)

  Object.entries(definition.properties ?? {}).forEach(
    ([propertyName, rawProperty]) => {
      const property = normalizePropertySchema(rawProperty)
      const propertyRequired = Boolean(
        definition.required?.includes(propertyName),
      )
      const propertyValues: Omit<
        Model,
        | '$refs'
        | 'base'
        | 'enum'
        | 'enums'
        | 'export'
        | 'imports'
        | 'isNullable'
        | 'link'
        | 'properties'
        | 'template'
        | 'type'
      > = {
        default: property.default,
        deprecated: property.deprecated === true,
        description: property.description || null,
        exclusiveMaximum: property.exclusiveMaximum,
        exclusiveMinimum: property.exclusiveMinimum,
        format:
          property.type === 'array'
            ? property.items?.format ?? property.format
            : property.format,
        in: '',
        isDefinition: false,
        isReadOnly: property.readOnly === true,
        isRequired: propertyRequired,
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
        uniqueItems: property.uniqueItems,
      }

      if (parent && discriminator?.propertyName == propertyName) {
        models = [
          ...models,
          {
            ...propertyValues,
            $refs: [],
            base: `'${mapPropertyValue(discriminator, parent)}'`,
            enum: [],
            enums: [],
            export: 'reference',
            imports: [],
            isNullable: isDefinitionNullable(property),
            link: null,
            properties: [],
            template: null,
            type: 'string',
          },
        ]
      } else if (property.$ref) {
        const model = getType({ options, type: property.$ref })
        models = [
          ...models,
          {
            ...propertyValues,
            $refs: model.$refs,
            base: model.base,
            enum: [],
            enums: [],
            export: 'reference',
            imports: model.imports,
            isNullable: model.isNullable || isDefinitionNullable(property),
            link: null,
            properties: [],
            template: model.template,
            type: model.type,
          },
        ]
      } else {
        const model = getModel({
          definition: property,
          initialValues: propertyValues,
          openApi,
          options,
          parentDefinition: definition,
          types,
        })
        model.isNullable = model.isNullable || isDefinitionNullable(property)
        models = [...models, model]
      }
    },
  )

  return models
}
