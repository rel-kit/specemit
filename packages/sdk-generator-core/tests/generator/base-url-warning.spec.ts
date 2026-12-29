/**
 * Regression for a relative server URL (issue 52). Swagger Petstore 3
 * declares `/api/v3`; the generated client took it as its base URL without a
 * word, and its first call fails in Node. Generation now adds one warning
 * that points at the server entry, and says nothing for an absolute URL.
 * The warning may only blame the server entry when the URL was read from it:
 * `relative-base-path.json` is a Swagger 2 document without a `host`, and a
 * run can set a relative base URL itself.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  baseUrlOrigin,
  recordRelativeBaseUrlIssue,
} from '../../src/generator/generate/baseUrlIssue'
import type { Client } from '@specemit/sdk-generator-shared/types/client'
import { generateFixture, rendering } from './generated-names-harness'

/**
 * Warnings about the base URL of one generated fixture.
 * @param fixture - File name under `tests/fixtures/openapi`.
 * @returns A lazy Effect yielding the matching issues.
 */
const baseUrlWarnings = (fixture: string) =>
  generateFixture(fixture).pipe(
    Effect.map(({ issues }) =>
      issues.filter((issue) => issue.code === 'SDK_BASE_URL_RELATIVE'),
    ),
    Effect.provide(rendering),
  )

it.live(
  'warns once when the server URL has no host',
  () =>
    Effect.gen(function* () {
      expect(yield* baseUrlWarnings('relative-server-url.json')).toEqual([
        {
          blocking: false,
          code: 'SDK_BASE_URL_RELATIVE',
          message:
            'The contract\'s server URL "/api/v3" is relative, so the generated client has no host to call. Pass an absolute `baseUrl` when creating the client.',
          severity: 'warning',
          sourceLocation: { kind: 'openapi', pointer: '/servers/0/url' },
        },
      ])
    }),
  60_000,
)

it.live(
  'says nothing for an absolute server URL',
  () =>
    Effect.gen(function* () {
      expect(
        yield* baseUrlWarnings('parameter-names-with-operators.json'),
      ).toEqual([])
    }),
  60_000,
)

it.live(
  'does not blame a server entry for a Swagger 2 base path without a host',
  () =>
    Effect.gen(function* () {
      expect(yield* baseUrlWarnings('relative-base-path.json')).toEqual([
        {
          blocking: false,
          code: 'SDK_BASE_URL_RELATIVE',
          message:
            'The contract names no host for its base path "/v2", so the generated client has no host to call. Pass an absolute `baseUrl` when creating the client.',
          severity: 'warning',
          sourceLocation: { kind: 'openapi' },
        },
      ])
    }),
  60_000,
)

it('names the run, not the contract, for a base URL the run set', () => {
  const document = { servers: [{ url: 'https://api.example.test' }] }
  expect(baseUrlOrigin(document, false)).toBe('servers')
  expect(baseUrlOrigin(document, true)).toBe('option')
  expect(baseUrlOrigin({ swagger: '2.0', basePath: '/v2' }, false)).toBe(
    'contract',
  )
  const client: Pick<Client, 'issues'> = {}
  recordRelativeBaseUrlIssue(client, '/proxy', 'option')
  expect(client.issues).toMatchObject([
    {
      message:
        'The base URL "/proxy" set for this run is relative, so the generated client has no host to call. Pass an absolute `baseUrl` when creating the client.',
      sourceLocation: { kind: 'openapi' },
    },
  ])
  expect(client.issues?.[0]?.sourceLocation).not.toHaveProperty('pointer')
})
