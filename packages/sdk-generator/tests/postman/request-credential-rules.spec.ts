/**
 * Rules for combining the credentials Postman requests send as fields
 * (issue #47, review follow-up). `credential-headers-any-order.json` sends an
 * API key and a bearer token in both header orders, a second header whose
 * name maps to the same scheme key, fields that only look like credentials,
 * and two requests on one operation of which only one sends a key.
 * `credential-header-with-collection-auth.json` adds request credentials to
 * a collection that already declares bearer auth.
 *
 * The specs read `security` and `parameters` of the inferred document: what
 * one request sends is required together whatever the header order, a
 * different `Authorization` scheme is an alternative, a credential only some
 * merged requests send is optional, and names off the allow-list stay
 * ordinary parameters.
 */
import { expect, it } from '@effect/vitest'
import { at, importFixture } from './postman-harness'

/** Collection whose requests list credential headers in different orders. */
const fixture = 'credential-headers-any-order.json'

/**
 * Read the security of one operation with its scheme keys sorted.
 * @param name - Fixture file name.
 * @param path - Path template of the operation.
 * @param method - Lower-case HTTP method.
 * @returns One sorted key list per alternative, or `undefined` when the
 * operation inherits the document's security.
 */
const security = (name: string, path: string, method = 'get') => {
  const value = at(importFixture(name).document, 'paths', path, method).security
  return Array.isArray(value)
    ? value.map((item) => Object.keys(Object(item)).sort())
    : undefined
}

it('requires the credentials of one request together in any header order', () => {
  const both = [['bearerAuth', 'xApiKeyHeader']]
  expect(security(fixture, '/first')).toEqual(both)
  expect(security(fixture, '/second')).toEqual(both)
})

it('gives a different header that maps to a used key its own scheme', () => {
  const { document } = importFixture(fixture)
  expect(at(document, 'components', 'securitySchemes')).toMatchObject({
    xApiKeyHeader: { type: 'apiKey', in: 'header', name: 'X-Api-Key' },
    xApiKeyHeader2: { type: 'apiKey', in: 'header', name: 'x_api_key' },
  })
  const third = at(document, 'paths', '/third', 'get')
  expect(third.security).toEqual([{ xApiKeyHeader2: [] }])
  expect(third.parameters).toMatchObject([{ in: 'header', name: 'X-Trace' }])
})

it('leaves variable-named headers and non-credential tokens as parameters', () => {
  const fourth = at(importFixture(fixture).document, 'paths', '/fourth', 'get')
  expect(fourth.security).toBeUndefined()
  const names = Object.values(Object(fourth.parameters)).map(
    (parameter) => Object(parameter).name,
  )
  expect(names.sort()).toEqual([
    'X-CSRF-Token',
    'X-Request-Token',
    'page_token',
    '{{custom_header}}',
  ])
})

it('keeps a credential optional when only some merged requests send it', () => {
  expect(security(fixture, '/charge', 'post')).toEqual([['xApiKeyHeader'], []])
})

it('adds request credentials to the collection auth already in force', () => {
  const name = 'credential-header-with-collection-auth.json'
  expect(importFixture(name).document.security).toEqual([{ bearerAuth: [] }])
  // An API key is sent together with the collection's bearer token.
  expect(security(name, '/orders')).toEqual([['bearerAuth', 'xApiKeyHeader']])
  // A Basic header replaces the bearer token for that request.
  expect(security(name, '/token', 'post')).toEqual([
    ['bearerAuth'],
    ['basicAuth'],
  ])
  expect(security(name, '/status')).toBeUndefined()
})
