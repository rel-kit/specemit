/**
 * Spec for draft-04 tuple typing: array-form `items` in a Swagger 2.0 document
 * becomes 2020-12 `prefixItems` in the canonical document, `additionalItems`
 * becomes `items`, and the rewrite is reported once with its occurrence count.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { at, canonicalizeFixture, withCode } from './fixture-harness'

it.effect('rewrites array-form items to prefixItems', () =>
  Effect.gen(function* () {
    const { document, diagnostics } =
      yield* canonicalizeFixture('tuple-items.json')
    const properties = at(
      document,
      'components',
      'schemas',
      'Channel',
      'properties',
    )
    expect(properties.latest).toEqual({
      prefixItems: [{ $ref: '#/components/schemas/Message' }, { type: 'null' }],
    })
    expect(properties.range).toEqual({
      type: 'array',
      prefixItems: [{ type: 'number' }, { type: 'number' }],
      items: false,
    })
    expect(withCode(diagnostics, 'OPENAPI_TUPLE_ITEMS_NORMALIZED')).toEqual([
      {
        code: 'OPENAPI_TUPLE_ITEMS_NORMALIZED',
        severity: 'info',
        phase: 'normalize',
        message:
          'Array-form `items` (draft-04 tuple typing) was rewritten to `prefixItems`, with `additionalItems` as `items`. (2 occurrences; the first is shown.)',
        pointer: '/components/schemas/Channel/properties/latest',
      },
    ])
  }),
)
