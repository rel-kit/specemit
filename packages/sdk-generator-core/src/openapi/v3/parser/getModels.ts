import {
  locateParseFailure,
  pointerSegment,
} from '../../common/parser/parseLocation'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import { getParametersMeta, getSchemasMeta } from '../../../utils/core/meta'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import { getModel } from './getModel'
import { getParameterSchema } from './parameter'

/**
 * Resolve models from the supplied openapi parsing inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `Pick<Client, "types" | "models">` result.
 */
export const getModels = (
  openApi: OpenApi,
  options: ParserOptions,
): Pick<Client, 'models' | 'types'> => {
  const types: Client['types'] = {}
  let models: Client['models'] = []

  if (!openApi.components) {
    return {
      models,
      types,
    }
  }

  Object.entries(openApi.components.schemas ?? {}).forEach(
    ([definitionName, definition]) => {
      const meta = getSchemasMeta(definitionName, options)
      types[meta.name] = meta
      const model = locateParseFailure(
        `/components/schemas/${pointerSegment(definitionName)}`,
        () =>
          getModel({
            definition,
            isDefinition: true,
            meta,
            openApi,
            options,
            types,
          }),
      )
      models = [...models, model]
    },
  )

  Object.entries(openApi.components.parameters ?? {}).forEach(
    ([definitionName, definition]) => {
      const schema = getParameterSchema(definition)
      if (!schema) {
        return
      }

      const meta = getParametersMeta(definitionName, options)
      types[meta.name] = meta
      const model = getModel({
        definition: schema,
        isDefinition: true,
        meta,
        openApi,
        options,
        types,
      })
      model.deprecated = definition.deprecated
      model.description = definition.description || null
      models = [...models, model]
    },
  )

  return {
    models,
    types,
  }
}
