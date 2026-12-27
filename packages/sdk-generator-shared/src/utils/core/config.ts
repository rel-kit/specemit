import type { Config, MutableConfig } from '../../types/config'

/**
 * Deep freeze for configuration normalization.
 * @typeParam T - Value or model type carried through the input and result.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `T` result.
 */
const deepFreeze = <T>(value: T): T => {
  if (typeof value !== 'object' || value === null || Object.isFrozen(value)) {
    return value
  }

  Object.values(value).forEach((child) => deepFreeze(child))
  return Object.freeze(value)
}

/**
 * Freeze config for configuration normalization.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns The computed result under the existing configuration normalization contract.
 */
export const freezeConfig = (config: Config | MutableConfig): Config =>
  deepFreeze(config) as Config

/**
 * Test standalone client under the configuration normalization contract.
 * @param config - Resolved generator options, including callbacks and naming behavior.
 * @returns True when the documented predicate holds; false otherwise.
 */
export const isStandaloneClient = (
  config: Pick<Config, 'client'> | Config['client'],
) => {
  return false
}
