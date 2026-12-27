import type { Client } from '@specemit/sdk-generator-shared/types/client'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import { reservedWordsRegExp } from '@specemit/sdk-generator-shared/utils/core/reservedWords'
import { getType } from '../../common/parser/type'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v2/interfaces/OpenApi'
import { getModel } from './getModel'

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

  Object.entries(openApi.definitions ?? {}).forEach(
    ([definitionName, definition]) => {
      const definitionType = getType({ options, type: definitionName })
      const name = definitionType.base.replace(reservedWordsRegExp, '_$1')
      const meta = {
        $ref: `#/definitions/${definitionName}`,
        name,
      }
      types[name] = meta
      const model = getModel({
        definition,
        isDefinition: true,
        meta,
        openApi,
        options,
        types,
      })
      models = [...models, model]
    },
  )

  return {
    models,
    types,
  }
}
