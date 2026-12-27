import { getType } from '../../openapi/common/parser/type'
import type { ParserOptions } from '@specemit/sdk-generator-shared/types/config'
import { refParametersPartial, refSchemasPartial } from './const'
import { reservedWordsRegExp } from '@specemit/sdk-generator-shared/utils/core/reservedWords'

/**
 * Resolve parameters meta from the supplied SDK generation inputs.
 * @param definitionName - Source schema name used for model identity.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `{ $ref: string; name: string; }` result.
 */
export const getParametersMeta = (
  definitionName: string,
  options: Pick<ParserOptions, 'client' | 'types'>,
) => {
  const definitionType = getType({ options, type: definitionName })

  /**
   * Prefix parameter names to avoid name conflicts with schemas.
   * Assuming people are mostly interested in importing schema types
   * and don't care about this name as much. It should be resolved in
   * a cleaner way, there just isn't a good deduplication strategy
   * today. This is a workaround in the meantime, hopefully reducing
   * the chance of conflicts.
   *
   * Example where this would break: schema named `ParameterFoo` and
   * parameter named `Foo` (this would transform to `ParameterFoo`)
   *
   * Note: there's a related code to this workaround in `getType()`
   * method that needs to be cleaned up when this is addressed.
   */
  const name = `Parameter${definitionType.base.replace(reservedWordsRegExp, '_$1')}`
  const meta = {
    $ref: refParametersPartial + definitionName,
    name,
  }
  return meta
}

/**
 * Resolve schemas meta from the supplied SDK generation inputs.
 * @param definitionName - Source schema name used for model identity.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `{ $ref: string; name: string; }` result.
 */
export const getSchemasMeta = (
  definitionName: string,
  options: Pick<ParserOptions, 'client' | 'types'>,
) => {
  const definitionType = getType({ options, type: definitionName })
  const name = definitionType.base.replace(reservedWordsRegExp, '_$1')
  const meta = {
    $ref: refSchemasPartial + definitionName,
    name,
  }
  return meta
}
