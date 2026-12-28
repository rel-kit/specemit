/**
 * Spec for documentation tag pages when a contract spells one tag in several
 * ways. Cloudflare tags operations with both `webhooks` and `Webhooks`; each
 * spelling used to produce its own tag page at the same path and generation
 * failed with `generated-docs-path-collision`. The fixture keeps two such
 * operations; the unit cases pin which spelling owns the page.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { createDocsTagResolver } from '../../src/generator/generate/docs/tagGroups'
import { generateFixture, rendering } from './generated-names-harness'

it.effect('writes one tag page for tags that differ only in case', () =>
  Effect.gen(function* () {
    const { files, issues } = yield* generateFixture(
      'tags-differing-only-in-case.json',
    )
    expect(issues.filter((issue) => issue.blocking)).toEqual([])
    const paths = files.map((file) => file.path)
    expect(paths.filter((path) => path === 'docs/webhooks.md')).toHaveLength(1)
    expect(paths).toEqual(
      expect.arrayContaining([
        'docs/webhooks/list-account-webhooks.md',
        'docs/webhooks/list-zone-webhooks.md',
      ]),
    )
  }).pipe(Effect.provide(rendering)),
)

it('files later spellings under the first one seen', () => {
  const resolve = createDocsTagResolver([])
  expect(resolve('webhooks')).toBe('webhooks')
  expect(resolve('Webhooks')).toBe('webhooks')
  expect(resolve('Stream Webhook')).toBe('Stream Webhook')
})

it('prefers the spelling the contract declares', () => {
  const resolve = createDocsTagResolver(['Brand Protection'])
  expect(resolve('brand_protection')).toBe('Brand Protection')
  expect(resolve('Brand Protection')).toBe('Brand Protection')
})
