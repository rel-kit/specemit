/**
 * `convert` on very large contracts (issue #21). Serializing the canonical
 * document produces a JSON and a YAML file for a folder, not a zip, so the
 * 50 MiB archive limit must not apply: a document whose two serializations
 * total more than 50 MiB serializes and gets a manifest. A serializer
 * failure is reported in phase `openapi-serialize`, not `postman-export`.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { serializeCanonicalOpenApiEffect } from '../../src/generator/artifact-workflows/postman'
import { artifactLimits } from '../../src/generator/artifact-workflows/types'
import { loadCanonical } from '../platform/platform-harness'

describe('canonical OpenAPI serialization', () => {
  it.live(
    'serializes a document whose JSON and YAML together exceed 50 MiB',
    () =>
      Effect.gen(function* () {
        const canonical = yield* loadCanonical('petstore-expanded-v3.json')
        const padding = 'a'.repeat(artifactLimits.outputBytes / 2)
        const result = yield* serializeCanonicalOpenApiEffect({
          ...canonical,
          document: { ...canonical.document, 'x-padding': padding },
        })
        const sizes = result.manifest.files.map((file) => file.size)
        expect(sizes).toHaveLength(2)
        expect(sizes[0]! + sizes[1]!).toBeGreaterThan(
          artifactLimits.outputBytes,
        )
      }).pipe(Effect.provide(NodeGeneratorPlatform)),
    120_000,
  )

  it.live('reports a serializer failure in the openapi-serialize phase', () =>
    Effect.gen(function* () {
      const canonical = yield* loadCanonical('petstore-expanded-v3.json')
      const error = yield* Effect.flip(
        serializeCanonicalOpenApiEffect({
          ...canonical,
          // JSON cannot represent a BigInt, so serialization throws.
          document: { ...canonical.document, 'x-count': 1n },
        }),
      )
      expect(error.phase).toBe('openapi-serialize')
    }).pipe(Effect.provide(NodeGeneratorPlatform)),
  )
})
