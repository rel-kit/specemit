/**
 * Regression for Postman `apikey` auth (issue #47). The converter declares
 * every API key as header `api_key`, so a collection whose key travels in
 * `X-API-Key` produced an MCP server that sent `api_key` and was refused.
 *
 * `apikey-auth-header-name.json` declares the key name `X-API-Key` on the
 * collection. The spec reads the security scheme of the inferred document and
 * the header the generated MCP server sets, and checks that the key value
 * stored in the collection reaches neither.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { repairApiKeyScheme } from '@specemit/sdk-generator-postman/generator/artifact-workflows/postman-apikey-auth'
import type { ArtifactDiagnostic } from '../../src/generator/artifact-workflows/types'
import { at, generateMcpFixture, importFixture } from './postman-harness'

/** Collection whose `apikey` auth names the header `X-API-Key`. */
const fixture = 'apikey-auth-header-name.json'

/** Value of the collection variable that holds the key. */
const storedKey = 'live-key-9f2c41'

/**
 * Build an `apikey` auth object.
 * @param name - Header or query parameter name.
 * @param location - Postman `in` value.
 * @returns The auth object as a collection writes it.
 */
const apiKeyAuth = (name: string, location: string) => ({
  type: 'apikey',
  apikey: [
    { key: 'key', value: name },
    { key: 'in', value: location },
  ],
})

it('declares the key under the name the collection gives it', () => {
  const { document } = importFixture(fixture)
  expect(at(document, 'components', 'securitySchemes').apikeyAuth).toEqual({
    type: 'apiKey',
    in: 'header',
    name: 'X-API-Key',
  })
  expect(document.security).toEqual([{ apikeyAuth: [] }])
  expect(JSON.stringify(document)).not.toContain(storedKey)
})

it('keeps a query placement and warns when placements differ', () => {
  const document = {
    components: { securitySchemes: { apikeyAuth: { type: 'apiKey' } } },
  }
  const diagnostics: ArtifactDiagnostic[] = []
  repairApiKeyScheme(
    document,
    {
      auth: apiKeyAuth('api_token', 'query'),
      item: [{ request: { auth: apiKeyAuth('X-Other', 'header') } }],
    },
    diagnostics,
  )
  expect(document.components.securitySchemes.apikeyAuth).toEqual({
    type: 'apiKey',
    in: 'query',
    name: 'api_token',
  })
  expect(diagnostics).toMatchObject([
    { code: 'POSTMAN_APIKEY_AUTH_AMBIGUOUS', severity: 'warning' },
  ])
  expect(diagnostics[0]?.message).toContain('query `api_token`')
})

it.live(
  'makes the MCP server send the key in that header',
  () =>
    Effect.gen(function* () {
      const files = yield* generateMcpFixture(fixture)
      const server = files.find((file) => file.path === 'src/server.ts')
      expect(server?.content).toContain("'X-API-Key': env[")
      expect(server?.content).not.toContain('api_key')
      expect(files.some((file) => file.content.includes(storedKey))).toBe(false)
    }),
  120_000,
)
