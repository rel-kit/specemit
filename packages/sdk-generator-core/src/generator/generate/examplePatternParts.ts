/**
 * Samples the two leaf constructs of a regular expression for
 * `examplePattern.ts`: a character class (`[0-9a-f]`) and an escape sequence
 * (`\d`, `\.`, `\u0041`, `\p{L}`). A class is sampled by trying the
 * characters it lists and then a few common ones against the class itself, so
 * ranges, negation and nested escapes need no parsing of their own. A
 * back-reference has no sample. The pattern is known to compile with the `u`
 * flag before these run, so a class cut out of it compiles too. Pure and
 * synchronous.
 */
import type { SampledPart } from './examplePattern.types'

/** Characters tried for a character class after the ones it lists itself. */
const classCandidates = 'aA01-_ .:/@+'

/** Sample text of the single-letter escapes; an escape not listed stands for its own character. */
const escapeSamples: Readonly<Record<string, string>> = {
  d: '0',
  D: 'a',
  w: 'a',
  W: '-',
  s: ' ',
  S: 'a',
  b: '',
  B: '',
  t: '\t',
  n: '\n',
  r: '\r',
}

/**
 * Find the `]` that closes a character class.
 * @param source - Pattern source.
 * @param start - Index of the opening `[`.
 * @returns Index of the closing `]`, or the source length when it is missing.
 */
export const classEnd = (source: string, start: number): number => {
  let index = start + 1
  while (index < source.length && source[index] !== ']')
    index += source[index] === '\\' ? 2 : 1
  return index
}

/**
 * Sample one character of a character class.
 * @param source - Pattern source.
 * @param start - Index of the opening `[`.
 * @returns A character the class accepts and the index after the class, or `undefined` when none of the candidates is accepted.
 */
export const sampleClass = (
  source: string,
  start: number,
): SampledPart | undefined => {
  const end = classEnd(source, start)
  const matcher = new RegExp(`^${source.slice(start, end + 1)}$`, 'u')
  const listed = source.slice(start + 1, end).replace(/[\\^]/g, '')
  const text = [...listed, ...classCandidates].find((candidate) =>
    matcher.test(candidate),
  )
  return text === undefined ? undefined : { text, next: end + 1 }
}

/**
 * Sample an escape sequence.
 * @param source - Pattern source.
 * @param start - Index of the backslash.
 * @returns The escaped character or a sample of its class, or `undefined` for a back-reference.
 */
export const sampleEscape = (
  source: string,
  start: number,
): SampledPart | undefined => {
  const name = source[start + 1] ?? ''
  if (/[1-9k]/.test(name)) return undefined
  const braced = /^[pP]\{[^}]*\}/.exec(source.slice(start + 1))
  if (braced) return { text: 'a', next: start + 1 + braced[0].length }
  const coded =
    /^(?:u\{([0-9a-fA-F]+)\}|u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2}))/.exec(
      source.slice(start + 1),
    )
  if (coded) {
    const point = Number.parseInt(coded[1] ?? coded[2] ?? coded[3] ?? '0', 16)
    return {
      text: String.fromCodePoint(point),
      next: start + 1 + coded[0].length,
    }
  }
  return { text: escapeSamples[name] ?? name, next: start + 2 }
}
