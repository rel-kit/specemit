/**
 * Fits the items of an array example to `minItems`, `maxItems` and
 * `uniqueItems`. `exampleConformance.ts` conforms each item first and hands
 * the list here. A list left empty (the sampler stops at its depth limit)
 * is first given one sampled item by `seedItems` when `minItems` asks for
 * any. A short list is filled by repeating its first item, up to
 * `maxFilledItems` from `exampleLimits.ts`. When the items must be unique the
 * fill uses variants of the first item instead (`tag`, `tag-2`, `tag-3`, or
 * the next numbers), each conformed to the item schema; if that still leaves
 * fewer distinct items than `minItems`, the whole array becomes a placeholder
 * from `examplePlaceholder.ts`. Pure and synchronous.
 */
import { fillTarget, maxFilledItems } from './exampleLimits'
import { examplePlaceholder, placeholderHint } from './examplePlaceholder'
import type { ContractNode, ContractValue } from './operationContract.types'

/**
 * Drop repeated items.
 * @param items - Example items.
 * @returns The items whose JSON text was not seen earlier in the list, in order.
 */
const distinct = (items: readonly ContractValue[]): ContractValue[] => {
  const seen = new Set<string>()
  return items.filter((item) => {
    const key = JSON.stringify(item)
    return seen.has(key) ? false : Boolean(seen.add(key))
  })
}

/**
 * Derive further values from one item.
 * @param first - First item of the list.
 * @param count - Variants wanted.
 * @returns Suffixed copies of a string or the following numbers; empty for any other kind of item, which has no obvious variant.
 */
const variantsOf = (first: ContractValue, count: number): ContractValue[] =>
  Array.from(
    { length: count },
    (_unused, index) => index,
  ).flatMap<ContractValue>((index) => {
    if (typeof first === 'string') return [`${first}-${index + 2}`]
    return typeof first === 'number' ? [first + index + 1] : []
  })

/**
 * Cut a list at `maxItems`.
 * @param schema - Resolved array schema.
 * @param items - Example items.
 * @returns The items up to `maxItems`, or all of them when the keyword is absent.
 */
const cut = (
  schema: ContractNode,
  items: readonly ContractValue[],
): ContractValue[] =>
  typeof schema.maxItems === 'number'
    ? items.slice(0, Math.max(schema.maxItems, 0))
    : [...items]

/**
 * Give an empty array example a first item when the schema asks for one.
 * @param schema - Resolved array schema.
 * @param items - Items already conformed to the item schema.
 * @param sampleItem - Samples and conforms one item from the item schema; `undefined` when none can be produced.
 * @returns The items as they are when there are any or `minItems` is absent or zero; otherwise the sampled item alone, or no items when sampling fails. `fitItems` repeats it up to `minItems`.
 */
export const seedItems = (
  schema: ContractNode,
  items: readonly ContractValue[],
  sampleItem: () => ContractValue | undefined,
): readonly ContractValue[] => {
  if (items.length > 0 || fillTarget(schema.minItems, maxFilledItems) === 0)
    return items
  const sampled = sampleItem()
  return sampled === undefined ? items : [sampled]
}

/**
 * Fit conformed items to the array's own bounds.
 * @param schema - Resolved array schema.
 * @param items - Items already conformed to the item schema.
 * @param conformItem - Conforms a variant to the item schema; `undefined` means the variant cannot be used.
 * @returns The fitted list, or a placeholder marker when `uniqueItems` and `minItems` cannot both be met.
 */
export const fitItems = (
  schema: ContractNode,
  items: readonly ContractValue[],
  conformItem: (item: ContractValue) => ContractValue | undefined,
): ContractValue => {
  const unique = schema.uniqueItems === true
  const kept = unique ? distinct(items) : items
  const minimum = fillTarget(schema.minItems, maxFilledItems)
  const [first] = kept
  if (first === undefined || kept.length >= minimum) return cut(schema, kept)
  const missing = minimum - kept.length
  if (!unique) return cut(schema, [...kept, ...Array(missing).fill(first)])
  const variants = variantsOf(first, missing).flatMap((variant) => {
    const conformed = conformItem(variant)
    return conformed === undefined || placeholderHint(conformed) !== undefined
      ? []
      : [conformed]
  })
  const filled = distinct([...kept, ...variants])
  return filled.length < minimum
    ? examplePlaceholder(`array of at least ${minimum} distinct items`)
    : cut(schema, filled)
}
