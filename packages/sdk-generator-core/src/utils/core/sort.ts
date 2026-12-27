/**
 * Compare names case-insensitively using English locale ordering.
 * @param a - Name on the left side of the comparison.
 * @param b - Name on the right side of the comparison.
 * @returns A negative, zero or positive comparator result; does not change either input.
 */
export function sort(a: string, b: string): number {
  const nameA = a.toLocaleLowerCase()
  const nameB = b.toLocaleLowerCase()
  return nameA.localeCompare(nameB, 'en')
}

/**
 * Compare named models using the generator's shared name ordering.
 * @typeParam T - Model whose name determines its position.
 * @param a - Model on the left side of the comparison.
 * @param b - Model on the right side of the comparison.
 * @returns A negative, zero or positive result based only on the model names.
 */
export const sorterByName = <
  T extends {
    /**
     * Name retained by the SDK generation contract.
     */
    name: string
  },
>(
  a: T,
  b: T,
) => sort(a.name, b.name)

/**
 * Sort a model array in place with case-insensitive English name ordering.
 * @typeParam T - Named model retained without copying.
 * @param items - Mutable array to reorder; its members retain identity.
 * @returns The same array after sorting.
 */
export function sortByName<
  T extends {
    /**
     * Name retained by the SDK generation contract.
     */
    name: string
  },
>(items: T[]): T[] {
  return items.sort(sorterByName)
}
