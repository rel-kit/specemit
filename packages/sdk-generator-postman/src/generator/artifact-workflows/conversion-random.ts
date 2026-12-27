/**
 * Makes `openapi-to-postmanv2` conversions reproducible. When the converter
 * fakes a value that the deterministic example projection did not supply
 * (for example a falsy example, an enum pick or a number), its bundled
 * json-schema-faker draws from its own `random` option, and the bundled
 * randexp and fuzz helpers call `Math.random` directly. The library offers
 * no seed option, so `withConversionRandom` installs one seeded generator in
 * both places for the duration of a single conversion and always restores the
 * previous functions. A process-wide one-permit semaphore serializes
 * conversions so two exports never share or interleave the seeded source.
 * While a conversion runs, any other code in the process that calls
 * `Math.random` also draws from the seeded source; conversions are short and
 * nothing in the generators relies on `Math.random` for security.
 */
/// <reference path="./json-schema-faker.d.ts" />
import type { PreviousRandom } from './conversion-random.types'
import * as Effect from 'effect/Effect'
import * as Semaphore from 'effect/Semaphore'
import schemaFaker from 'openapi-to-postmanv2/assets/json-schema-faker.js'

/** One conversion at a time: the random source is process-global state. */
const conversionPermit = Semaphore.makeUnsafe(1)

/**
 * A small-state PRNG (sfc32) seeded from a hex digest.
 * @param seedHex - At least 32 hex characters, for example a SHA-256 digest.
 * @returns A generator of numbers in `[0, 1)`; the same seed always yields the same sequence.
 */
const seededRandom = (seedHex: string): (() => number) => {
  const words = [0, 8, 16, 24].map((offset) =>
    Number.parseInt(seedHex.slice(offset, offset + 8).padEnd(8, '0'), 16),
  )
  let [a, b, c, d] = words as [number, number, number, number]
  return () => {
    a |= 0
    b |= 0
    c |= 0
    d |= 0
    const t = (((a + b) | 0) + d) | 0
    d = (d + 1) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (c << 21) | (c >>> 11)
    c = (c + t) | 0
    return (t >>> 0) / 4294967296
  }
}

/**
 * Install one seeded generator as both random sources.
 * @param seedHex - Digest identifying the converted contract.
 * @returns A lazy install yielding the previous sources.
 */
const install = (seedHex: string) =>
  Effect.sync((): PreviousRandom => {
    const previous = { math: Math.random, faker: schemaFaker.option('random') }
    const random = seededRandom(seedHex)
    Math.random = random
    schemaFaker.option({ random })
    return previous
  })

/**
 * Put the previous random sources back.
 * @param previous - Sources captured by `install`.
 * @returns A lazy restore that runs on success, failure and interruption.
 */
const restore = (previous: PreviousRandom) =>
  Effect.sync(() => {
    Math.random = previous.math
    schemaFaker.option({ random: previous.faker })
  })

/**
 * Run one Postman conversion with a random source seeded from the contract.
 * @typeParam A - Conversion result.
 * @typeParam E - Conversion failures, unchanged.
 * @typeParam R - Services the conversion needs.
 * @param seedHex - The canonical document's SHA-256, so identical input yields identical faked values.
 * @param conversion - The converter call; it must not start other conversions.
 * @returns The conversion, serialized with every other conversion and with the previous random sources restored on every exit.
 */
export const withConversionRandom = <A, E, R>(
  seedHex: string,
  conversion: Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> =>
  conversionPermit.withPermit(
    Effect.acquireUseRelease(install(seedHex), () => conversion, restore),
  )
