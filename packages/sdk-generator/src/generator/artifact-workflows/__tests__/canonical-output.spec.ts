import { expect, test } from 'bun:test'
import * as Effect from 'effect/Effect'
import { canonicalizeSpecification } from '../specification'
import { artifactFromCanonicalProgram } from '../program'
import { sha256, stableJson } from '../core'

/**
 * Source used by SDK generation.
 */
const source = await Bun.file(
  new URL(
    '../../../../fixtures/artifact-workflows/postman-repeated-request-no-responses.json',
    import.meta.url,
  ),
).text()
test('canonical outputs reuse the saved contract without parsing or converting the original source', async () => {
  const canonical = await Effect.runPromise(
    canonicalizeSpecification({ content: source }),
  )
  // A saved snapshot remains usable independently of the input parser/converter.
  const saved = {
    ...canonical,
    originalSource: 'opaque historical source',
    rawSha256: sha256('opaque historical source'),
  }
  const result = await Effect.runPromise(
    artifactFromCanonicalProgram(saved, {
      action: 'openapi-export',
      source: { content: saved.originalSource },
    }),
  )
  expect(result.kind).toBe('artifact')
  if (result.kind !== 'artifact') throw new Error('Expected output')
  expect(result.manifest.source.canonicalSha256).toBe(canonical.canonicalSha256)
  expect(result.manifest.source.rawSha256).toBe(saved.rawSha256)
  expect(result.canonicalJson).toBe(stableJson(canonical.document))
  await expect(
    Effect.runPromise(
      artifactFromCanonicalProgram(
        { ...saved, canonicalSha256: '0'.repeat(64) },
        { action: 'openapi-export', source: { content: source } },
      ),
    ),
  ).rejects.toThrow('integrity')
})

test('Scalar output is deterministic, locally bundled, typechecked and preserves canonical identity', async () => {
  const canonical = await Effect.runPromise(
    canonicalizeSpecification({ content: source }),
  )
  const request = {
    action: 'scalar-reference' as const,
    source: { content: source },
  }
  const first = await Effect.runPromise(
    artifactFromCanonicalProgram(canonical, request),
  )
  const second = await Effect.runPromise(
    artifactFromCanonicalProgram(canonical, request),
  )
  expect(first).toEqual(second)
  if (first.kind !== 'artifact') throw new Error('Expected output')
  expect(first.manifest.artifactType).toBe('scalar-reference')
  expect(first.manifest.source.canonicalSha256).toBe(canonical.canonicalSha256)
  expect(
    first.files.find((file) => file.path === 'viewer.js')?.content,
  ).toContain('hideTestRequestButton: false')
  expect(
    first.files.find((file) => file.path === 'index.html')?.content,
  ).not.toContain('https://')
  expect(
    first.files.find((file) => file.path === 'scalar.js')?.content.length,
  ).toBeGreaterThan(100_000)
  expect(first.files.some((file) => file.path === 'SCALAR-LICENSE.txt')).toBe(
    true,
  )
  expect(
    first.manifest.files.some((file) => file.path === 'manifest.json'),
  ).toBe(false)
}, 240_000)
