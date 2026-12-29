/**
 * Spec for the environment variable names of MCP credentials (issue 52): a
 * scheme named `api_key` gave `SPECEMIT_API_KEY_KEY`. The kind is left out
 * when the scheme name already ends with it, and names stay distinct.
 */
import { expect, it } from '@effect/vitest'
import { credentialVariable } from '../../src/generator/artifact-workflows/mcp-credential-env'

it('leaves the kind out when the base already ends with it', () => {
  const taken = new Set<string>()
  expect(credentialVariable('SPECEMIT_API_KEY', 'KEY', taken)).toBe(
    'SPECEMIT_API_KEY',
  )
  expect(credentialVariable('SPECEMIT_ACCESS_TOKEN', 'TOKEN', taken)).toBe(
    'SPECEMIT_ACCESS_TOKEN',
  )
  expect(credentialVariable('SPECEMIT_BEARERAUTH', 'TOKEN', taken)).toBe(
    'SPECEMIT_BEARERAUTH_TOKEN',
  )
  expect(credentialVariable('SPECEMIT_APIKEYAUTH', 'KEY', taken)).toBe(
    'SPECEMIT_APIKEYAUTH_KEY',
  )
})

it('keeps names distinct when the short form is taken', () => {
  const taken = new Set<string>()
  expect(credentialVariable('SPECEMIT_API', 'KEY', taken)).toBe(
    'SPECEMIT_API_KEY',
  )
  expect(credentialVariable('SPECEMIT_API_KEY', 'KEY', taken)).toBe(
    'SPECEMIT_API_KEY_KEY',
  )
  expect(credentialVariable('SPECEMIT_API_KEY', 'KEY', taken)).toBe(
    'SPECEMIT_API_KEY_KEY_2',
  )
})
