import camelcase from 'camelcase'

import type { NamingOptions } from '@specemit/sdk-generator-shared/types/config'

/**
 * Transform service name for SDK generation.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string` result.
 */
export const transformServiceName = (
  name: string,
  options: Pick<NamingOptions, 'services'>,
) => {
  if (options.services.name) {
    return options.services.name.replace('{{name}}', name)
  }
  return name
}

/**
 * Transform type name for SDK generation.
 * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string` result.
 */
export const transformTypeName = (
  name: string,
  options: Pick<NamingOptions, 'types'>,
) => {
  if (options.types.name === 'PascalCase') {
    return camelcase(name, { pascalCase: true })
  }
  return name
}
