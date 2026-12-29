/**
 * Regression for Postman requests that share a method and path (issue #48).
 * They become one operation, which used to take the name of one variant,
 * a bare `{ type: object }` body and only some of the examples.
 *
 * `merged-requests-different-names.json` posts a sale and two identical
 * voids to `/payment/request`, and two different queries under one name to
 * `/payment/query`. The specs read the operation names, the description, the
 * inferred body schema, the named examples and the merge diagnostics.
 * `merged-requests-repeated-body.json` posts one body twice and bodies with
 * arrays of objects, which must not make any field required by themselves.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { resolveSdkOperationNames } from '@specemit/sdk-generator-core/generator/artifact-workflows/sdk'
import {
  at,
  canonicalizeFixture,
  importFixture,
  withCode,
} from './postman-harness'

/** Collection whose requests share a method and path. */
const fixture = 'merged-requests-different-names.json'

it('names an operation from method and path when request names differ', () => {
  const { document } = importFixture(fixture)
  const merged = at(document, 'paths', '/payment/request', 'post')
  expect(merged.operationId).toBe('postPaymentRequest')
  expect(merged.summary).toBe('POST /payment/request')
  expect(merged.description).toContain(
    'Combines 3 Postman requests that share this method and path: "Create a sale", "Void a transaction".',
  )
  const sameName = at(document, 'paths', '/payment/query', 'post')
  expect(sameName.operationId).toBe('queryATransaction')
  expect(sameName.summary).toBe('Query a transaction')
})

it('infers the body schema as the union of the variants', () => {
  const { document } = importFixture(fixture)
  const media = at(
    at(document, 'paths', '/payment/request', 'post'),
    'requestBody',
    'content',
    'application/json',
  )
  expect(media.schema).toEqual({
    type: 'object',
    properties: {
      profile_id: {},
      tran_type: { type: 'string' },
      cart_amount: { type: 'number' },
      customer: {
        type: 'object',
        properties: { name: { type: 'string' } },
      },
      tran_ref: { type: 'string' },
    },
    required: ['profile_id', 'tran_type', 'cart_amount'],
  })
})

it('keeps every variant as a named example without exact duplicates', () => {
  const { document } = importFixture(fixture)
  const examples = (path: string) =>
    at(
      at(document, 'paths', path, 'post'),
      'requestBody',
      'content',
      'application/json',
      'examples',
    )
  expect(Object.keys(examples('/payment/request'))).toEqual([
    'Create a sale',
    'Void a transaction',
  ])
  expect(examples('/payment/query')).toEqual({
    'Query a transaction': { value: { tran_ref: 'TST21' } },
    'Query a transaction (2)': { value: { cart_id: 'cart_1' } },
  })
})

it('reports each merged request with the size of its group', () => {
  const { diagnostics } = importFixture(fixture)
  expect(
    withCode(diagnostics, 'POSTMAN_CONFLICTING_REQUESTS_MERGED').map(
      ({ message, pointer }) => [pointer, message],
    ),
  ).toEqual([
    [
      '/item/1',
      'Requests for this operation have conflicting definitions; 3 requests were merged into POST /payment/request as `postPaymentRequest`. Review the inferred merged contract.',
    ],
    [
      '/item/4',
      'Requests for this operation have conflicting definitions; 2 requests were merged into POST /payment/query as `queryATransaction`. Review the inferred merged contract.',
    ],
  ])
  expect(
    withCode(diagnostics, 'POSTMAN_REPEATED_OPERATION_MERGED'),
  ).toMatchObject([{ pointer: '/item/2' }])
})

it.effect('keeps a one-letter word apart in the SDK method names', () =>
  Effect.gen(function* () {
    const { operations } = yield* canonicalizeFixture(fixture)
    expect([...resolveSdkOperationNames(operations).values()].sort()).toEqual([
      'postPaymentRequest',
      'prepareACheckout',
      'queryATransaction',
    ])
  }),
)

/**
 * Read the inferred JSON body schema of one merged POST operation.
 * @param path - Path template of the operation.
 * @returns The schema object of its `application/json` body.
 */
const repeatedBodySchema = (path: string) =>
  at(
    at(
      importFixture('merged-requests-repeated-body.json').document,
      'paths',
      path,
      'post',
    ),
    'requestBody',
    'content',
    'application/json',
    'schema',
  )

it('requires nothing when the merged requests send the same body', () => {
  const schema = repeatedBodySchema('/orders')
  expect(Object.keys(at(schema, 'properties'))).toEqual(['customer', 'items'])
  expect(JSON.stringify(schema)).not.toContain('required')
})

it('never requires the fields of objects inside an array', () => {
  const schema = repeatedBodySchema('/carts')
  expect(schema.required).toEqual(['id', 'lines'])
  expect(at(schema, 'properties', 'lines', 'items')).toEqual({
    type: 'object',
    properties: { sku: { type: 'string' }, qty: { type: 'integer' } },
  })
})

it('keeps the description of a merged request and appends the names', () => {
  const { document } = importFixture('credential-in-json-body.json')
  expect(at(document, 'paths', '/oauth/token', 'post').description).toBe(
    'Exchanges client credentials for a token.\n\nCombines 2 Postman requests that share this method and path: "Create token", "Refresh token". Each request with a JSON body is kept as a named request example.',
  )
})
