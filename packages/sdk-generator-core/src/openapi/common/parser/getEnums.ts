import { unique } from '../../../utils/core/unique'
import type { Enum } from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import type { WithEnumExtension } from '@specemit/sdk-generator-shared/openapi/common/interfaces/WithEnumExtension'

/**
 * Resolve enums from the supplied openapi parsing inputs.
 * @param definition - Source contract definition whose constraints and references inform this result.
 * @param values - Input values from which the helper constructs its result.
 * @returns The `Enum[]` result.
 */
export const getEnums = (
  definition: WithEnumExtension,
  values?: ReadonlyArray<string | number>,
): Enum[] => {
  if (!Array.isArray(values)) {
    return []
  }

  /**
   * Descriptions for openapi parsing.
   */
  const descriptions = (definition['x-enum-descriptions'] ?? []).filter(
    (value) => typeof value === 'string',
  )

  /**
   * Names for openapi parsing.
   */
  const names = (
    definition['x-enum-varnames'] ??
    definition['x-enumNames'] ??
    []
  ).filter((value) => typeof value === 'string')

  return values
    .filter(unique)
    .filter((value) => typeof value === 'number' || typeof value === 'string')
    .map((value, index) => ({
      customDescription: descriptions[index],
      customName: names[index],
      description: undefined,
      value,
    }))
}
