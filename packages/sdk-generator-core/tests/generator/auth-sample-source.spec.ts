/**
 * Unit cases for `authSampleSource.ts`, which decides what the README and the
 * docs pages sample (issue 60): document-level security first, else the
 * first operation that declares any, else nothing, and the browser
 * credentials options only for an API key sent in a cookie, wherever in the
 * contract that requirement is declared.
 */
import { expect, it } from '@effect/vitest'
import {
  contractAuthSample,
  credentialsOptions,
  sampledSecurityRequirements,
} from '../../src/generator/generate/authSampleSource'

/** Security schemes shared by the cases below. */
const securitySchemes = {
  key: { type: 'apiKey', in: 'header', name: 'X-Key' },
  session: { type: 'apiKey', in: 'cookie', name: 'sid' },
  token: { type: 'http', scheme: 'bearer' },
}

/**
 * Build a contract with one public and one secured operation.
 * @param documentSecurity - Requirement names of the document-level `security`.
 * @param operationSecurity - Requirement names of the secured operation.
 * @returns A raw OpenAPI document.
 */
const contractWith = (
  documentSecurity: readonly string[],
  operationSecurity: readonly string[],
) => ({
  openapi: '3.0.3',
  security: documentSecurity.map((name) => ({ [name]: [] })),
  components: { securitySchemes },
  paths: {
    '/open': { get: { security: [] } },
    '/closed': {
      post: { security: operationSecurity.map((name) => ({ [name]: [] })) },
    },
  },
})

it('prefers document-level security over an operation', () => {
  const requirements = sampledSecurityRequirements(
    contractWith(['token'], ['key']),
  )
  expect(requirements.map(({ schemes }) => schemes[0]?.name)).toEqual(['token'])
})

it('falls back to the first operation that declares security', () => {
  const { requirements, sample } = contractAuthSample(contractWith([], ['key']))
  expect(requirements).toHaveLength(1)
  expect(sample.config).toEqual({ authHeaders: { 'X-Key': 'YOUR_API_KEY' } })
})

it('samples nothing for a public contract', () => {
  const { requirements, sample, credentials } = contractAuthSample(
    contractWith([], []),
  )
  expect(requirements).toEqual([])
  expect(sample).toEqual({ config: {}, setupLines: [] })
  expect(credentials).toEqual({})
})

it('adds the credentials options only when a cookie carries the key', () => {
  expect(credentialsOptions(contractWith(['token'], ['key']))).toEqual({})
  expect(credentialsOptions(contractWith(['token'], ['session']))).toEqual({
    WITH_CREDENTIALS: true,
    CREDENTIALS: 'include',
  })
  expect(credentialsOptions(contractWith(['session'], []))).toEqual({
    WITH_CREDENTIALS: true,
    CREDENTIALS: 'include',
  })
})
