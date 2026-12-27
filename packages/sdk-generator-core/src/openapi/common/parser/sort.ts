/**
 * Sort list of values and ensure that required parameters are first so that we do not generate
 * invalid types. Optional parameters cannot be positioned after required ones.
 * @typeParam T - Value or model type carried through the input and result.
 * @param values - Input values from which the helper constructs its result.
 * @returns The `T[]` result.
 */
export function toSortedByRequired<
  T extends {
    /**
     * Is required retained by the openapi parsing contract.
     */
    isRequired: boolean

    /**
     * Default retained by the openapi parsing contract.
     */
    default?: unknown
  },
>(values: T[]): T[] {
  return values.sort((a, b) => {
    const aNeedsValue = a.isRequired && a.default === undefined
    const bNeedsValue = b.isRequired && b.default === undefined
    if (aNeedsValue && !bNeedsValue) return -1
    if (bNeedsValue && !aNeedsValue) return 1
    return 0
  })
}
