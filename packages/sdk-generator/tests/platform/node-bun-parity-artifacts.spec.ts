/**
 * Node-versus-Bun parity for the docs, Postman, Scalar and MCP targets over
 * every distinct fixture of the approved positive parity entries. For each
 * fixture and target the Node composition and the Bun default must produce
 * the same outcome: identical file paths and bytes, or the same typed failure
 * tag and code when the target rejects the contract. Docs and Postman use no
 * platform service; they are run twice so every target is covered, and
 * `tests/postman/determinism.spec.ts` checks Postman bytes against Bun's.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { positiveParityEntries } from '../../test/parity/parityEntries'
import { loadCanonical, outcomeOf } from './platform-harness'
import {
  docsFiles,
  mcpFiles,
  postmanFiles,
  scalarFiles,
} from './platform-targets'

/** Each fixture once, in first-appearance order. */
const fixtures = [
  ...new Set(positiveParityEntries.map((entry) => entry.fixture)),
]

describe('Node versus Bun artifact parity', () => {
  for (const fixture of fixtures) {
    it.live(
      `${fixture}: docs, Postman, Scalar and MCP match on Node and Bun services`,
      () =>
        Effect.gen(function* () {
          const canonical = yield* loadCanonical(fixture)
          const docs = yield* outcomeOf(docsFiles(canonical, fixture))
          expect(docs.kind).toBe('files')
          expect(docs).toEqual(yield* outcomeOf(docsFiles(canonical, fixture)))

          const postman = yield* outcomeOf(postmanFiles(canonical))
          expect(postman.kind).toBe('files')
          expect(postman).toEqual(yield* outcomeOf(postmanFiles(canonical)))

          const nodeScalar = yield* outcomeOf(scalarFiles(canonical, 'node'))
          expect(nodeScalar).toEqual(
            yield* outcomeOf(scalarFiles(canonical, 'bun')),
          )
          // Scalar has no selection or input limits, so every positive fixture must render.
          expect(nodeScalar.kind).toBe('files')
          const nodeMcp = yield* outcomeOf(mcpFiles(canonical, 'node'))
          expect(nodeMcp).toEqual(yield* outcomeOf(mcpFiles(canonical, 'bun')))
        }).pipe(Effect.provide(NodeGeneratorPlatform)),
      300_000,
    )
  }
})
