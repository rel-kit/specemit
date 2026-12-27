import type { Model } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import type { Dictionary } from '@specemit/sdk-generator-shared/openapi/common/interfaces/Dictionary'
import { stripNamespace } from '../../common/parser/stripNamespace'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiDiscriminator } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiDiscriminator'

/**
 * Inverse dictionary for openapi parsing.
 * @param map - Map supplied to this operation under its declared contract.
 * @returns The `Dictionary<string>` result.
 */
const inverseDictionary = (map: Dictionary<string>): Dictionary<string> => {
  const m2: Dictionary<string> = {}
  for (const key in map) {
    const mappedKey = map[key]
    if (mappedKey) {
      m2[mappedKey] = key
    }
  }
  return m2
}

/**
 * Find one of parent discriminator for openapi parsing.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param parent - Containing model or declaration used to resolve nested context.
 * @returns The `OpenApiDiscriminator | undefined` result.
 */
export const findOneOfParentDiscriminator = (
  openApi: OpenApi,
  parent?: Model,
): OpenApiDiscriminator | undefined => {
  if (openApi.components && parent) {
    for (const definitionName in openApi.components.schemas) {
      if (openApi.components.schemas.hasOwnProperty(definitionName)) {
        const schema = openApi.components.schemas[definitionName]
        if (
          schema &&
          schema.discriminator &&
          schema.oneOf?.length &&
          schema.oneOf.some(
            (definition) =>
              definition.$ref && stripNamespace(definition.$ref) == parent.name,
          )
        ) {
          return schema.discriminator
        }
      }
    }
  }
  return undefined
}

/**
 * Map property value for openapi parsing.
 * @param discriminator - Schema discriminator used to select a union member.
 * @param parent - Containing model or declaration used to resolve nested context.
 * @returns The `string` result.
 */
export const mapPropertyValue = (
  discriminator: OpenApiDiscriminator,
  parent: Model,
): string => {
  if (discriminator.mapping) {
    const mapping = inverseDictionary(discriminator.mapping)

    /**
     * Key for openapi parsing.
     */
    const key = Object.keys(mapping).find(
      (item) => stripNamespace(item) == parent.name,
    )
    const mappedValue = key ? mapping[key] : undefined
    if (mappedValue) {
      return mappedValue
    }
  }
  return parent.name
}
