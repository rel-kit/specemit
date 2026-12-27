/**
 * Postman export determinism: identical input and options must yield
 * identical bytes, whether exports run one after another or concurrently, and
 * on Node as on Bun. `petstore-expanded-v3.json` covers both former sources of
 * randomness: a `default` response the example projection used to skip, and
 * values the converter still fakes, now drawn from the seeded source in
 * `withConversionRandom`. The spec also checks the seeded source is removed
 * after a conversion, including a failed one.
 */
import { describe, expect, it } from '@effect/vitest'
import { createHash } from 'node:crypto'
import * as Effect from 'effect/Effect'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { withConversionRandom } from '@specemit/sdk-generator-postman/generator/artifact-workflows/conversion-random'
import { stableJson } from '../../src/generator/artifact-workflows/core'
import { exportPostman } from '../../src/generator/artifact-workflows/postman'
import type { CanonicalOpenApi } from '../../src/generator/artifact-workflows/types'
import { loadCanonical } from '../platform/platform-harness'

/**
 * SHA-256 prefix of the petstore-expanded collection as exported by Bun
 * (`bun` run of the same export, two separate processes). Equal here means
 * Node reproduces Bun's bytes.
 */
const bunCollectionHash = '92bbdb5d6ad2d8f9'

/**
 * Export a contract with default options and serialize it the way artifacts are written.
 * @param canonical - Accepted canonical contract.
 * @returns A lazy stable JSON string of the collection.
 */
const exportBytes = (canonical: CanonicalOpenApi) =>
  exportPostman(canonical).pipe(
    Effect.map((result) => stableJson(result.collection)),
  )

describe('Postman export determinism', () => {
  it.live(
    'exports petstore-expanded-v3 to identical bytes sequentially, concurrently and across runtimes',
    () =>
      Effect.gen(function* () {
        const canonical = yield* loadCanonical('petstore-expanded-v3.json')
        const first = yield* exportBytes(canonical)
        expect(yield* exportBytes(canonical)).toBe(first)
        const concurrent = yield* Effect.all(
          [
            exportBytes(canonical),
            exportBytes(canonical),
            exportBytes(canonical),
          ],
          { concurrency: 'unbounded' },
        )
        expect(concurrent).toEqual([first, first, first])
        expect(
          createHash('sha256').update(first).digest('hex').slice(0, 16),
        ).toBe(bunCollectionHash)
      }).pipe(Effect.provide(NodeGeneratorPlatform)),
    120_000,
  )

  it.effect(
    'restores Math.random after a successful and a failed conversion',
    () =>
      Effect.gen(function* () {
        const original = Math.random
        const seeded = yield* withConversionRandom(
          'a'.repeat(64),
          Effect.sync(() => Math.random),
        )
        expect(seeded).not.toBe(original)
        expect(Math.random).toBe(original)
        const failure = yield* Effect.flip(
          withConversionRandom(
            'b'.repeat(64),
            Effect.fail('conversion failed'),
          ),
        )
        expect(failure).toBe('conversion failed')
        expect(Math.random).toBe(original)
      }),
  )
})
