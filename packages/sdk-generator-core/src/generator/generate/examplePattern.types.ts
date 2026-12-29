/**
 * Types of `examplePattern.ts`, which walks a regular expression source and
 * builds a string that matches it. The walk is a set of small readers that
 * each consume one construct and say where the next one starts.
 */

/** Text produced for one construct of the pattern and the index after it. */
export interface SampledPart {
  /** Sample text of the construct; empty for an anchor or a word boundary. */
  readonly text: string

  /** Index in the pattern source of the first character after the construct. */
  readonly next: number
}

/** How often the construct before a quantifier is repeated in the sample. */
export interface SampledRepeat {
  /** Repetitions written into the sample. */
  readonly count: number

  /** Index in the pattern source of the first character after the quantifier. */
  readonly next: number
}
