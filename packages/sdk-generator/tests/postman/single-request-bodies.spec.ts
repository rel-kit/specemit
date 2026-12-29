/**
 * Regression for the body of a request that is not merged with another one
 * (issue 61). Such a JSON body kept the converter's bare `{ type: object }`
 * schema, a raw JSON body without a JSON marker became `text/plain`, and a
 * credential in a saved response body was copied into the response example.
 *
 * `single-request-json-body.json` has a JSON request with a saved response
 * that returns a client secret and an access token, a raw JSON body with no
 * `Content-Type` header and no language, and a raw body that is plain text.
 */
import { expect, it } from '@effect/vitest'
import { at, importFixture, withCode } from './postman-harness'

/** Collection of three requests that each stand alone. */
const fixture = 'single-request-json-body.json'

it('infers the schema of an unmerged JSON body from its example', () => {
  const { document } = importFixture(fixture)
  const media = at(
    at(document, 'paths', '/payments', 'post'),
    'requestBody',
    'content',
    'application/json',
  )
  expect(media.schema).toEqual({
    type: 'object',
    properties: {
      amount: { type: 'integer' },
      currency: { type: 'string' },
      capture: { type: 'boolean' },
      source: {
        type: 'object',
        properties: { type: { type: 'string' }, name: { type: 'string' } },
      },
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: { sku: { type: 'string' }, qty: { type: 'integer' } },
        },
      },
    },
  })
})

it('reads a raw body that parses as JSON as a JSON body', () => {
  const { document } = importFixture(fixture)
  const content = at(
    at(document, 'paths', '/refunds', 'post'),
    'requestBody',
    'content',
  )
  expect(Object.keys(content)).toEqual(['application/json'])
  expect(at(content, 'application/json').schema).toEqual({
    type: 'object',
    properties: {
      payment_id: { type: 'string' },
      amount: { type: 'integer' },
    },
  })
  // Plain text stays text.
  const note = at(at(document, 'paths', '/notes', 'post'), 'requestBody')
  expect(Object.keys(at(note, 'content'))).toEqual(['text/plain'])
})

it('replaces credentials inside a saved response body', () => {
  const { document, diagnostics } = importFixture(fixture)
  const media = at(
    at(document, 'paths', '/payments', 'post'),
    'responses',
    '201',
    'content',
    'application/json',
  )
  expect(at(media, 'examples', 'default').value).toEqual({
    id: 'pay_1',
    client_secret: '{{SPECEMIT_CLIENT_SECRET}}',
    session: { access_token: '{{SPECEMIT_ACCESS_TOKEN}}' },
  })
  const notices = withCode(diagnostics, 'POSTMAN_CREDENTIAL_REDACTED')
  expect(notices.map(({ pointer }) => pointer)).toEqual([
    '/item/0/response/0/body',
    '/item/0/response/0/body',
  ])
  expect(notices[0]?.message).toContain(
    'The `client_secret` member of a saved response body carries a credential.',
  )
  const output = JSON.stringify({ document, diagnostics })
  expect(output).not.toContain('cs_live_9f8e7d6c5b4a')
  expect(output).not.toContain('at_live_1a2b3c4d5e6f')
})
