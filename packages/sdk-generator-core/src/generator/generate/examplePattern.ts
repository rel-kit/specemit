/**
 * Builds a sample string for a schema `pattern`, so an example can satisfy the
 * regular expression the generated validator enforces (Twilio's account SID
 * `^AC[0-9a-fA-F]{32}$` becomes `AC000…0`). `exampleScalars.ts` calls it
 * when neither the documented example nor the schema's `default` or `enum`
 * matches.
 *
 * The walk understands literals, escapes, character classes, groups,
 * alternation (the first branch is taken) and quantifiers (the minimum count,
 * or one for `*`). Look-arounds and back-references are not sampled, and a
 * pattern `exampleLimits.ts` calls unbounded is not even compiled. The
 * result is always tested against the real expression, compiled with the `u`
 * flag as the validator compiles it, and `undefined` is returned when the
 * walk gives up or the test fails; the caller then leaves a placeholder.
 * Pure and synchronous.
 */
import { isBoundedPattern } from './exampleLimits'
import { classEnd, sampleClass, sampleEscape } from './examplePatternParts'
import type { SampledPart, SampledRepeat } from './examplePattern.types'
import { isUnicodePattern } from './schemaEmitter.keywords'

/** Longest sample one quantified construct may add. */
const maxRepeatedLength = 256

/**
 * Skip the alternatives that follow the first branch of a group.
 * @param source - Pattern source.
 * @param start - Index of the `|` that ends the first branch.
 * @returns Index of the `)` closing the enclosing group, or the source length at the top level.
 */
const skipAlternatives = (source: string, start: number): number => {
  let depth = 0
  let index = start
  while (index < source.length) {
    const character = source[index]
    if (character === ')' && depth === 0) return index
    if (character === '\\') index += 2
    else if (character === '[') index = classEnd(source, index) + 1
    else {
      if (character === '(') depth += 1
      if (character === ')') depth -= 1
      index += 1
    }
  }
  return source.length
}

/**
 * Read the quantifier after a construct.
 * @param source - Pattern source.
 * @param start - Index right after the construct.
 * @returns The repetitions to write (the minimum, or one for `*`) and the index after the quantifier and its lazy `?`.
 */
const readRepeat = (source: string, start: number): SampledRepeat => {
  const braces = /^\{(\d+)(?:,\d*)?\}/.exec(source.slice(start))
  const simple: Readonly<Record<string, number>> = { '*': 1, '+': 1, '?': 0 }
  const symbol = source[start] ?? ''
  if (!braces && !Object.hasOwn(simple, symbol))
    return { count: 1, next: start }
  const next = start + (braces ? braces[0].length : 1)
  return {
    count: braces ? Number(braces[1]) : simple[symbol] ?? 1,
    next: source[next] === '?' ? next + 1 : next,
  }
}

/**
 * Sample a group, taking its first alternative.
 * @param source - Pattern source.
 * @param start - Index of the opening `(`.
 * @returns The group's sample and the index after its `)`, or `undefined` for a look-around or an unclosed group.
 */
const sampleGroup = (
  source: string,
  start: number,
): SampledPart | undefined => {
  const prefix = /^\((\?:|\?<[A-Za-z_$][\w$]*>)?/.exec(source.slice(start))
  const body = start + (prefix?.[0].length ?? 1)
  if (source[body] === '?') return undefined
  const inner = sampleBranch(source, body)
  if (!inner || source[inner.next] !== ')') return undefined
  return { text: inner.text, next: inner.next + 1 }
}

/**
 * Sample one construct: an anchor, a group, a class, an escape or a literal.
 * @param source - Pattern source.
 * @param start - Index of the construct's first character.
 * @returns Its sample and the index after it, or `undefined` when it cannot be sampled.
 */
const sampleAtom = (source: string, start: number): SampledPart | undefined => {
  const character = String.fromCodePoint(source.codePointAt(start) ?? 0)
  if (character === '^' || character === '$')
    return { text: '', next: start + 1 }
  if (character === '(') return sampleGroup(source, start)
  if (character === '[') return sampleClass(source, start)
  if (character === '\\') return sampleEscape(source, start)
  return {
    text: character === '.' ? 'a' : character,
    next: start + character.length,
  }
}

/**
 * Sample the first alternative starting at an index.
 * @param source - Pattern source.
 * @param start - Index where a group body or the whole pattern begins.
 * @returns The sample and the index of the `)` or end that stops it; later alternatives are skipped. `undefined` when a construct cannot be sampled.
 */
function sampleBranch(source: string, start: number): SampledPart | undefined {
  let text = ''
  let index = start
  while (index < source.length && source[index] !== ')') {
    if (source[index] === '|')
      return { text, next: skipAlternatives(source, index) }
    const atom = sampleAtom(source, index)
    if (!atom) return undefined
    const repeat = readRepeat(source, atom.next)
    if (atom.text.length * repeat.count > maxRepeatedLength) return undefined
    text += atom.text.repeat(repeat.count)
    index = repeat.next
  }
  return { text, next: index }
}

/**
 * Build a string that matches a schema `pattern`.
 * @param pattern - Regular expression source from the contract.
 * @returns A matching sample, or `undefined` when the pattern does not compile with the `u` flag, could backtrack without bound, uses a construct the walk does not sample, or the built string fails the expression.
 */
export const samplePattern = (pattern: string): string | undefined => {
  if (!isUnicodePattern(pattern) || !isBoundedPattern(pattern)) return undefined
  const sampled = sampleBranch(pattern, 0)
  if (!sampled || sampled.next < pattern.length) return undefined
  return new RegExp(pattern, 'u').test(sampled.text) ? sampled.text : undefined
}
