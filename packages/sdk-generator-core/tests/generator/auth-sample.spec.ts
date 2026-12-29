/**
 * Regression for the authentication sample of generated documentation (issue
 * 49). The README and the SDK configuration docs printed
 * `Authorization: 'Bearer YOUR_BEARER_TOKEN'` for every API. `authSample` now
 * derives the sample from the contract's security requirements; each case
 * below is one scheme kind found in the reviewed real-world contracts
 * (bearer, Basic, an API key in a named header, an API key in the query
 * string, OAuth 2, two requirements, and no security at all). Two schemes
 * that share the `Authorization` header are shown once, mutual TLS is not
 * shown as a bearer token, and the resource lines of the README follow the
 * same sample.
 */
import { expect, it } from '@effect/vitest'
import {
  authSample,
  resourceAuthLines,
} from '../../src/generator/generate/authSample'
import type { NormalizedSecurityScheme } from '../../src/generator/generate/security.types'

/**
 * Build the sample for one requirement made of the given schemes.
 * @param schemes - Schemes the API wants together.
 * @returns The sample `authSample` derives for that single requirement.
 */
const sampleOf = (...schemes: NormalizedSecurityScheme[]) =>
  authSample([{ schemes }])

it('shows a bearer token for HTTP bearer and OAuth 2', () => {
  for (const type of ['http', 'oauth2', 'openIdConnect']) {
    const sample = sampleOf({ name: 'auth', type, scheme: 'bearer' })
    expect(sample.config).toEqual({
      authHeaders: { Authorization: 'Bearer YOUR_BEARER_TOKEN' },
    })
    expect(sample.setupLines.at(-1)).toBe(
      'sdk.client.setAuthHeaders({ Authorization: `Bearer ${token}` });',
    )
  }
})

it('shows a Basic header built from a username and password', () => {
  const sample = sampleOf({ name: 'basic', type: 'http', scheme: 'Basic' })
  expect(sample.config.authHeaders).toEqual({
    Authorization: 'Basic YOUR_BASE64_CREDENTIALS',
  })
  expect(sample.setupLines).toEqual([
    "const username = 'YOUR_USERNAME';",
    "const password = 'YOUR_PASSWORD';",
    'sdk.client.setAuthHeaders({ Authorization: `Basic ${btoa(`${username}:${password}`)}` });',
  ])
})

it('names the header of an API key', () => {
  const sample = sampleOf({
    name: 'key',
    type: 'apiKey',
    in: 'header',
    key: 'X-API-Key',
  })
  expect(sample.config).toEqual({
    authHeaders: { 'X-API-Key': 'YOUR_API_KEY' },
  })
  expect(sample.setupLines.at(-1)).toBe(
    "sdk.client.setAuthHeaders({ 'X-API-Key': apiKey });",
  )
})

it('puts a query API key in globalQuery, not in a header', () => {
  const sample = sampleOf({
    name: 'key',
    type: 'apiKey',
    in: 'query',
    key: 'api_key',
  })
  expect(sample.config).toEqual({ globalQuery: { api_key: 'YOUR_API_KEY' } })
  expect(sample.setupLines.at(-1)).toBe(
    'sdk.client.setConfig({ globalQuery: { api_key: apiKey } });',
  )
})

it('samples only the first of several requirements, with all its schemes', () => {
  const sample = authSample([
    {
      schemes: [
        { name: 'key', type: 'apiKey', in: 'header', key: 'X-Key' },
        { name: 'app', type: 'apiKey', in: 'query', key: 'app_id' },
      ],
    },
    { schemes: [{ name: 'oauth', type: 'oauth2' }] },
  ])
  expect(sample.config).toEqual({
    authHeaders: { 'X-Key': 'YOUR_API_KEY' },
    globalQuery: { app_id: 'YOUR_API_KEY' },
  })
  expect(sample.setupLines.join('\n')).not.toContain('Bearer')
})

it('shows no credentials when the contract declares no security', () => {
  expect(authSample([])).toEqual({ config: {}, setupLines: [] })
})

it('shows one Authorization value when Basic and bearer are required together', () => {
  const sample = sampleOf(
    { name: 'basic', type: 'http', scheme: 'basic' },
    { name: 'token', type: 'http', scheme: 'bearer' },
  )
  expect(sample.config).toEqual({
    authHeaders: { Authorization: 'Basic YOUR_BASE64_CREDENTIALS' },
  })
  expect(sample.setupLines).toEqual([
    '// This API asks for more than one credential in the Authorization header together; only the first is shown.',
    "const username = 'YOUR_USERNAME';",
    "const password = 'YOUR_PASSWORD';",
    'sdk.client.setAuthHeaders({ Authorization: `Basic ${btoa(`${username}:${password}`)}` });',
  ])
})

it('explains mutual TLS instead of showing a bearer token', () => {
  const sample = sampleOf({ name: 'cert', type: 'mutualTLS' })
  expect(sample.config).toEqual({})
  expect(sample.setupLines).toEqual([
    '// This API authenticates with a client certificate (mutual TLS). Configure the certificate on the HTTP agent of your runtime; no header is sent for it.',
  ])
  expect(sample.setupLines.join('\n')).not.toContain('Bearer')
})

it('sets on a resource what the contract asks for, and nothing for a public API', () => {
  expect(resourceAuthLines(authSample([]), 'sdk.pets', true)).toEqual([])
  const keyed = sampleOf(
    { name: 'key', type: 'apiKey', in: 'header', key: 'X-Key' },
    { name: 'app', type: 'apiKey', in: 'query', key: 'app_id' },
  )
  expect(resourceAuthLines(keyed, 'sdk.pets', true)).toEqual([
    "sdk.pets.setAuthHeaders({ 'X-Key': 'YOUR_API_KEY' });",
    "sdk.pets.setQuery({ app_id: 'YOUR_API_KEY' });",
  ])
  expect(resourceAuthLines(keyed, 'sdk.client', false)).toEqual([
    "sdk.client.setAuthHeaders({ 'X-Key': 'YOUR_API_KEY' });",
  ])
})
