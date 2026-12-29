/**
 * Regression for credentials written into raw JSON request bodies. The
 * import copies a request body into the example of its operation, and every
 * request merged into an operation becomes a named example, so a literal
 * `client_secret` or `password` used to reach the OpenAPI document and
 * everything generated from it.
 *
 * `credential-in-json-body.json` posts two bodies to `/oauth/token` holding a
 * client secret, a nested password, a token and a refresh token that is
 * already a variable; one request also sends a literal bearer token whose
 * bare value recurs in another request's query. The specs check that every
 * literal is gone from the document, the diagnostics and the generated MCP
 * project, that placeholders and existing variables remain, and that each
 * replacement is reported.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  at,
  generateMcpFixture,
  importFixture,
  withCode,
} from './postman-harness'

/** Collection with credentials inside its JSON bodies. */
const fixture = 'credential-in-json-body.json'

/** Literal credential values stored in that collection. */
const literals = [
  'cs_live_literal_9f31',
  'hunter2-literal',
  'tok_body_literal_5542',
  'bearer_literal_abcdef123456',
]

it('replaces credentials inside JSON bodies in every named example', () => {
  const { document } = importFixture(fixture)
  const media = at(
    at(document, 'paths', '/oauth/token', 'post'),
    'requestBody',
    'content',
    'application/json',
  )
  expect(media.examples).toEqual({
    'Create token': {
      value: {
        client_id: 'app',
        client_secret: '{{SPECEMIT_CLIENT_SECRET}}',
        login: {
          Password: '{{SPECEMIT_PASSWORD}}',
          refresh_token: '{{refresh_token}}',
        },
      },
    },
    'Refresh token': {
      value: { client_id: 'app', token: '{{SPECEMIT_TOKEN}}', pin: 1234 },
    },
  })
})

it('reports each replaced member and leaks no literal value', () => {
  const { document, diagnostics } = importFixture(fixture)
  const messages = withCode(diagnostics, 'POSTMAN_CREDENTIAL_REDACTED')
    .filter(({ pointer }) => pointer?.endsWith('/body/raw'))
    .map(({ message }) => message)
  expect(messages).toHaveLength(3)
  expect(messages[0]).toContain(
    'The `client_secret` member of the JSON request body carries a credential. Its value was replaced with `{{SPECEMIT_CLIENT_SECRET}}`',
  )
  const output = JSON.stringify({ document, diagnostics })
  for (const literal of literals) expect(output).not.toContain(literal)
})

it.live(
  'leaks no literal value into the generated MCP project',
  () =>
    Effect.gen(function* () {
      const files = yield* generateMcpFixture(fixture)
      expect(files.length).toBeGreaterThan(0)
      for (const literal of literals)
        expect(files.some((file) => file.content.includes(literal))).toBe(false)
    }),
  120_000,
)
