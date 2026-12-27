import type { Model } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import type { OpenApiParameter } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApiParameter'
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'
import { getDefinitionTypes } from '../../v3/parser/inferType'
import type { OperationParameter } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'

/**
 * Select a schema default and resolve numeric enum indices to emitted enum values.
 * @param definition - Schema or parameter containing the source default and declared type.
 * @param model - Optional parsed enum metadata used to translate a numeric default.
 * @returns The supported default, retaining null and undefined; unsupported declared types yield undefined.
 */
export const getDefault = (
  definition: OpenApiSchema | OpenApiParameter,
  model?: Model | OperationParameter,
): unknown | undefined => {
  if (definition.default === undefined || definition.default === null) {
    return definition.default
  }

  const definitionTypes = getDefinitionTypes(definition)

  const type =
    definitionTypes.find((type) => type !== 'null') || typeof definition.default

  switch (type) {
    case 'int':
    case 'integer':
    case 'number':
      if (
        model?.export === 'enum' &&
        model.enum?.[definition.default as number]
      ) {
        const enumerator = model.enum[definition.default as number]
        if (!enumerator) {
          return definition.default
        }
        const { value } = enumerator
        return value
      }
      return definition.default
    case 'array':
    case 'boolean':
    case 'object':
    case 'string':
      return definition.default
    default:
      return undefined
  }
}
