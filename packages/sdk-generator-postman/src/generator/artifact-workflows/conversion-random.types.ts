/**
 * State captured by `conversion-random.ts` when it installs the seeded random
 * source, so the previous sources can be restored after the conversion.
 */

/** The random functions in place before a conversion, restored afterwards. */
export interface PreviousRandom {
  /** The global `Math.random` used by the bundled randexp and fuzz helpers. */
  readonly math: () => number

  /** The faker's own `random` option. */
  readonly faker: () => number
}
