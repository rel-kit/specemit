/**
 * Regression for credentials a Postman request sends as a header or a query
 * parameter (issue #47). Such a field used to be removed with a diagnostic
 * that promised a "runtime placeholder", and nothing replaced it: the
 * document declared no security, so the generated MCP server could not
 * authenticate.
 *
 * `credential-header-per-request.json` sends `authorization: {{server_key}}`
 * on every request and, on one request, a literal `X-Api-Key` and a literal
 * `access_token` query parameter. `credential-header-bearer-and-basic.json`
 * sends `Bearer` and `Basic` values on some requests only. The specs read the
 * schemes and requirements of the inferred document, the diagnostic text,
 * and check that no literal secret reaches the document or the MCP project.
 * `request-credential-rules.spec.ts` covers how several credentials combine.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  at,
  generateMcpFixture,
  importFixture,
  withCode,
} from './postman-harness'

/** Collection whose requests carry their credentials as fields. */
const fixture = 'credential-header-per-request.json'

/** Literal credential values stored in that collection. */
const literals = ['sk_live_51HxLiteralSecret', 'tok_literal_7731']

it('declares a header every request carries on the document', () => {
  const { document } = importFixture(fixture)
  expect(at(document, 'components').securitySchemes).toEqual({
    authorizationHeader: {
      type: 'apiKey',
      in: 'header',
      name: 'authorization',
    },
    xApiKeyHeader: { type: 'apiKey', in: 'header', name: 'X-Api-Key' },
    accessTokenQuery: { type: 'apiKey', in: 'query', name: 'access_token' },
  })
  expect(document.security).toEqual([{ authorizationHeader: [] }])
  expect(at(document, 'paths', '/payments', 'post').security).toBeUndefined()
})

it('requires the other credentials on their operation only', () => {
  const { document } = importFixture(fixture)
  const refunds = at(document, 'paths', '/refunds', 'get')
  expect(refunds.security).toEqual([
    { authorizationHeader: [], xApiKeyHeader: [], accessTokenQuery: [] },
  ])
  expect(refunds.parameters).toMatchObject([
    { in: 'query', name: 'page_token' },
  ])
})

it('names the scheme in the diagnostic and leaks no literal value', () => {
  const { document, diagnostics } = importFixture(fixture)
  const messages = withCode(diagnostics, 'POSTMAN_CREDENTIAL_REDACTED').map(
    (diagnostic) => diagnostic.message,
  )
  expect(
    messages.filter((text) => text.includes('`authorizationHeader`')),
  ).toHaveLength(3)
  expect(messages.join('\n')).toContain(
    'security scheme `xApiKeyHeader` (apiKey in header `X-Api-Key`)',
  )
  const output = JSON.stringify({ document, diagnostics })
  for (const literal of literals) expect(output).not.toContain(literal)
})

it('reads Bearer and Basic values as HTTP schemes per operation', () => {
  const { document } = importFixture('credential-header-bearer-and-basic.json')
  expect(at(document, 'components').securitySchemes).toEqual({
    basicAuth: { type: 'http', scheme: 'basic' },
    bearerAuth: { type: 'http', scheme: 'bearer' },
  })
  expect(document.security).toBeUndefined()
  expect(at(document, 'paths', '/oauth/token', 'post').security).toEqual([
    { basicAuth: [] },
  ])
  expect(at(document, 'paths', '/orders/1', 'get').security).toEqual([
    { bearerAuth: [] },
  ])
  expect(at(document, 'paths', '/status', 'get').security).toBeUndefined()
})

it.live(
  'lets the MCP server authenticate with the declared header',
  () =>
    Effect.gen(function* () {
      const files = yield* generateMcpFixture(fixture)
      const server = files.find((file) => file.path === 'src/server.ts')
      expect(server?.content).toContain('authorization: env[')
      for (const literal of literals)
        expect(files.some((file) => file.content.includes(literal))).toBe(false)
    }),
  120_000,
)
