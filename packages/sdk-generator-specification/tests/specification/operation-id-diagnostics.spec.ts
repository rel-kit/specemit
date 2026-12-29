/**
 * Spec for the findings about generator identifiers (issue 52). A contract
 * without `operationId`s used to get one identical `info` line per operation.
 * `operations-without-ids.json` has four operations without an id, one whose
 * id is not an identifier and one that needs no change; canonicalization
 * reports one grouped finding per kind, with the count, examples and the JSON
 * Pointer of the first operation.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { canonicalizeFixture, withCode } from './fixture-harness'

/** Canonical model of the fixture. */
const canonical = canonicalizeFixture('operations-without-ids.json')

it.effect('groups generated identifiers into one finding with examples', () =>
  Effect.gen(function* () {
    const { diagnostics } = yield* canonical
    expect(withCode(diagnostics, 'OPENAPI_OPERATION_ID_GENERATED')).toEqual([
      {
        code: 'OPENAPI_OPERATION_ID_GENERATED',
        severity: 'info',
        phase: 'normalize',
        message:
          'No operationId on 4 operations; names are derived from method and path: GET /anything, POST /anything, GET /drip and 1 more. The source contract is unchanged.',
        pointer: '/paths/~1anything/get',
      },
    ])
  }),
)

it.effect('groups normalized identifiers and names the source id', () =>
  Effect.gen(function* () {
    const { diagnostics, operations } = yield* canonical
    const listUsers = operations.find(
      (item) => item.originalOperationId === 'users.list',
    )
    expect(listUsers?.operationId).not.toBe('users.list')
    expect(withCode(diagnostics, 'OPENAPI_OPERATION_ID_NORMALIZED')).toEqual([
      {
        code: 'OPENAPI_OPERATION_ID_NORMALIZED',
        severity: 'info',
        phase: 'normalize',
        message: `The operationId is not a usable identifier on 1 operation; a generator-safe one is used instead: "users.list" is "${listUsers?.operationId}". The source contract is unchanged.`,
        pointer: '/paths/~1users/get',
      },
    ])
  }),
)
