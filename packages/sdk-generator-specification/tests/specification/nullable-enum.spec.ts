/**
 * Spec for nullable enums across the upgrade to OpenAPI 3.1. A 3.0 schema
 * with `nullable: true` and an `enum` that does not list `null` (GitHub
 * `issue.state_reason`) must come out with `null` in both its `type` array
 * and its `enum`, or validators generated from it reject the `null` the
 * generated types allow. The repair is reported once with its occurrence
 * count. A 3.1 document that pairs `type: [T, 'null']` with an `enum` lacking
 * `null` is the author's own strict statement and is left as written.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { at, canonicalizeFixture, withCode } from './fixture-harness'

/** Diagnostic code of the repair under test. */
const repairCode = 'OPENAPI_NULLABLE_ENUM_NULL_ADDED'

it.effect('adds null to the enum of a nullable 3.0 schema', () =>
  Effect.gen(function* () {
    const { document, diagnostics } = yield* canonicalizeFixture(
      'nullable-enum-without-null.json',
    )
    const properties = at(
      document,
      'components',
      'schemas',
      'Issue',
      'properties',
    )
    expect(properties.state_reason).toEqual({
      type: ['string', 'null'],
      enum: ['completed', 'not_planned', null],
    })
    // Already listed, not nullable, and a property that is merely named `enum`.
    expect(properties.lock_reason).toEqual({
      type: ['string', 'null'],
      enum: ['spam', null],
    })
    expect(properties.state).toEqual({
      type: 'string',
      enum: ['open', 'closed'],
    })
    expect(properties.enum).toEqual({ type: ['string', 'null'] })
    expect(withCode(diagnostics, repairCode)).toEqual([
      {
        code: repairCode,
        severity: 'info',
        phase: 'normalize',
        message:
          'A schema with `nullable: true` had an `enum` without `null`; `null` was added so the upgraded schema still accepts it.',
        pointer: '/components/schemas/Issue/properties/state_reason',
      },
    ])
  }),
)

it.effect('leaves a 3.1 enum without null as the author wrote it', () =>
  Effect.gen(function* () {
    const { document, diagnostics } = yield* canonicalizeFixture(
      'type-null-enum-without-null.json',
    )
    const properties = at(
      document,
      'components',
      'schemas',
      'Issue',
      'properties',
    )
    expect(properties.lock_reason).toEqual({
      type: ['string', 'null'],
      enum: ['spam', 'resolved'],
    })
    expect(withCode(diagnostics, repairCode)).toEqual([])
  }),
)
