/**
 * Bounds of the example walk. A contract is untrusted input, so
 * `exampleConformance.ts`, `exampleItems.ts`, `exampleScalars.ts` and
 * `examplePattern.ts` read their limits here: how deep and how many schema
 * nodes one example may visit, how many members of a union are looked at, how
 * far `minItems` and `minLength` are filled, and which `pattern` sources are
 * safe to compile and run. A pattern that is
 * too long, or that repeats a group which itself holds a quantifier or an
 * alternation (`(a+)+`, `(a|a){24}`), can take exponential time on a
 * non-matching string, so it is never run; the caller prints a placeholder
 * comment for that value instead. Pure and synchronous.
 */
import { classEnd } from './examplePatternParts'
import type { ContractValue } from './operationContract.types'

/** Deepest schema nesting one example walk enters. */
export const maxExampleDepth = 12

/** Most schema nodes one example walk visits before it returns values as they are. */
export const maxExampleNodes = 5000

/** Most members of one `oneOf`, `anyOf` or `allOf` the walk looks at when it chooses a union member. */
export const maxUnionMembers = 32

/** Levels of `allOf` parts and nested unions followed when a value is tested against a union member. */
export const maxFitNesting = 2

/** Most items a `minItems` fill produces. */
export const maxFilledItems = 8

/** Longest string a `minLength` fill produces, in UTF-16 units. */
export const maxFilledLength = 256

/** Longest `pattern` source that is compiled and run. */
export const maxPatternLength = 512

/**
 * Read a `minItems` or `minLength` keyword as a fill target.
 * @param keyword - Keyword value from the schema.
 * @param cap - Highest target the caller fills to.
 * @returns The keyword when it is a non-negative integer, cut at the cap; zero for anything else, such as `2.5`, a negative number or a string.
 */
export const fillTarget = (
  keyword: ContractValue | undefined,
  cap: number,
): number =>
  typeof keyword === 'number' && Number.isInteger(keyword) && keyword > 0
    ? Math.min(keyword, cap)
    : 0

/**
 * Measure a quantifier that can repeat its construct more than once.
 * @param source - Pattern source.
 * @param start - Index to read at.
 * @returns Length of `*`, `+`, `{n,}` or a brace count above one at that index; zero for `?`, `{1}`, `{0,1}` and anything that is not a quantifier.
 */
const repeatLength = (source: string, start: number): number => {
  if (source[start] === '*' || source[start] === '+') return 1
  const braces = /^\{(\d+)(,(\d*))?\}/.exec(source.slice(start, start + 24))
  if (!braces) return 0
  const [text, least, range, most] = braces
  const highest = range === undefined ? Number(least) : Number(most || Infinity)
  return highest > 1 ? text.length : 0
}

/**
 * Tell whether a pattern source is safe to compile and run on example values.
 * @param pattern - Regular expression source from the contract.
 * @returns False when the source is longer than `maxPatternLength` or repeats a group that contains a quantifier or an alternation; true otherwise.
 */
export const isBoundedPattern = (pattern: string): boolean => {
  if (pattern.length > maxPatternLength) return false
  // One flag per open group, the last being the innermost: true once the
  // group holds a repeating quantifier or an alternation.
  const groups: boolean[] = [false]
  let closedRisky = false
  let index = 0
  while (index < pattern.length) {
    const character = pattern[index]
    const repeat = repeatLength(pattern, index)
    if (repeat && closedRisky) return false
    closedRisky = false
    if (repeat) groups[groups.length - 1] = true
    if (character === '|') groups[groups.length - 1] = true
    if (character === '(') groups.push(false)
    if (character === ')' && groups.length > 1) {
      closedRisky = groups.pop() ?? false
      if (closedRisky) groups[groups.length - 1] = true
    }
    if (repeat) index += repeat
    else if (character === '\\') index += 2
    else index = character === '[' ? classEnd(pattern, index) + 1 : index + 1
  }
  return true
}
