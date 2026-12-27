import { describe, expect, test } from 'bun:test'
import * as Effect from 'effect/Effect'
import { parse } from 'yaml'
import fixture from '../../../../fixtures/artifact-workflows/compatibility.json'
import repeatedWithoutResponses from '../../../../fixtures/artifact-workflows/postman-repeated-request-no-responses.json'
import { canonicalizeSpecification } from '../specification'
import { exportPostman, serializeCanonicalOpenApi } from '../postman'
import {
  preparePostmanImport,
  validatePostmanCollection,
} from '../postman-input'
import { stableJson } from '../core'

/**
 * Executable validation contract for schema at the postman conversion boundary.
 */
const schema =
  'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'

/**
 * Collection used by postman conversion.
 */
const collection = {
  info: { name: 'Nested import', schema },
  variable: [
    { key: 'baseUrl', value: 'https://api.example.test' },
    { key: 'token', value: 'super-secret-token' },
  ],
  auth: {
    type: 'bearer',
    bearer: [{ key: 'token', value: '{{token}}', type: 'string' }],
  },
  event: [
    {
      listen: 'prerequest',
      script: { exec: ['throw new Error("must never execute")'] },
    },
  ],
  item: [
    {
      name: 'Pets',
      item: [
        {
          name: 'List pets',
          request: {
            method: 'GET',
            url: {
              raw: '{{baseUrl}}/pets?disabled=off',
              host: ['{{baseUrl}}'],
              path: ['pets'],
              query: [
                { key: 'disabled', value: 'off', disabled: true },
                { key: 'limit', value: '10' },
              ],
            },
          },
          response: [
            {
              name: 'Example',
              originalRequest: {
                method: 'GET',
                url: 'https://api.example.test/pets',
              },
              status: 'OK',
              code: 200,
              header: [{ key: 'Content-Type', value: 'application/json' }],
              body: '[{"id":"pet1"}]',
            },
          ],
        },
        {
          name: 'Upload',
          request: {
            method: 'POST',
            url: 'https://api.example.test/files',
            body: {
              mode: 'formdata',
              formdata: [
                { key: 'file', type: 'file', src: '/private/never-read.txt' },
              ],
            },
          },
        },
      ],
    },
  ],
}

/**
 * Jsonc and form collection used by postman conversion.
 */
const jsoncAndFormCollection = {
  info: { name: 'JSONC and form examples', schema },
  item: [
    {
      name: 'Create case',
      request: {
        method: 'POST',
        header: [{ key: 'Content-Type', value: 'application/json' }],
        url: 'https://api.example.test/cases',
        body: {
          mode: 'raw',
          raw: `{
            // This note is useful to a human but invalid in JSON.
            "name": "Example case",
            "base64_content": "${'A'.repeat(600)}"
          }`,
          options: { raw: { language: 'json' } },
        },
      },
    },
    {
      name: 'Create token',
      request: {
        method: 'POST',
        url: 'https://api.example.test/token',
        body: {
          mode: 'urlencoded',
          urlencoded: [
            { key: 'grant_type', value: 'client_credentials', type: 'text' },
            { key: 'scope', value: 'read', type: 'text' },
            { key: 'scope', value: 'write', type: 'text' },
          ],
        },
      },
    },
  ],
}

describe('Postman contract adapters', () => {
  test('OAuth metadata stays valid while credentials are redacted on import', async () => {
    const input = {
      info: { name: 'OAuth', schema },
      item: [
        {
          name: 'Pets',
          request: {
            method: 'GET',
            url: 'https://api.example.test/pets',
            auth: {
              type: 'oauth2',
              oauth2: [
                {
                  key: 'authorizationUrl',
                  value: 'https://auth.example.test/authorize',
                },
                { key: 'tokenUrl', value: 'https://auth.example.test/token' },
                { key: 'scope', value: 'read:pets write:pets' },
                { key: 'accessToken', value: 'secret-access-token' },
                { key: 'clientSecret', value: 'secret-client-value' },
              ],
            },
          },
        },
      ],
    }
    const prepared = stableJson(preparePostmanImport(input).collection)
    expect(prepared).toContain('https://auth.example.test/authorize')
    expect(prepared).toContain('https://auth.example.test/token')
    expect(prepared).not.toContain('secret-access-token')
    expect(prepared).not.toContain('secret-client-value')
    const imported = await Effect.runPromise(
      canonicalizeSpecification({ content: JSON.stringify(input) }),
    )
    expect(imported.operations).toHaveLength(1)
  })
  test('turns commented JSON and form metadata into typed request examples', async () => {
    const original = stableJson(jsoncAndFormCollection)
    const canonical = await Effect.runPromise(
      canonicalizeSpecification({ content: original }),
    )
    const cases = canonical.operations.find(
      (operation) => operation.path === '/cases',
    )!
    const token = canonical.operations.find(
      (operation) => operation.path === '/token',
    )!
    expect(
      cases.requestBody?.content['application/json']?.examples?.['Create case'],
    ).toEqual({
      value: {
        name: 'Example case',
        base64_content: 'A'.repeat(600),
      },
    })
    expect(
      token.requestBody?.content['application/x-www-form-urlencoded']
        ?.examples?.['Create token'],
    ).toEqual({
      value: {
        grant_type: 'client_credentials',
        scope: ['read', 'write'],
      },
    })
    expect(canonical.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(
      expect.arrayContaining([
        'POSTMAN_JSON_COMMENTS_REMOVED',
        'POSTMAN_RESPONSES_MISSING',
      ]),
    )
    expect(stableJson(jsoncAndFormCollection)).toBe(original)
  })

  test('merges requests without saved responses into a valid undocumented response contract', async () => {
    const original = stableJson(repeatedWithoutResponses)
    const canonical = await Effect.runPromise(
      canonicalizeSpecification({ content: original }),
    )
    expect(canonical.operations).toHaveLength(1)
    const operation = canonical.operations[0]!
    expect(operation.responses).toEqual({
      default: {
        description:
          'No response contract was provided because this Postman request has no saved responses.',
      },
    })
    expect(operation.requestBody).toMatchObject({
      content: {
        'application/json': {
          examples: {
            'Pending case': { value: { status: 'pending' } },
            'Completed case': { value: { status: 'completed' } },
          },
        },
      },
    })
    expect(
      canonical.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === 'POSTMAN_CONFLICTING_REQUESTS_MERGED',
      ),
    ).toBe(true)
    expect(
      canonical.diagnostics.some(
        (diagnostic) => diagnostic.code === 'POSTMAN_RESPONSES_MISSING',
      ),
    ).toBe(true)
    expect(stableJson(repeatedWithoutResponses)).toBe(original)
  })
  test('validates against the official schema and rejects malformed requests', () => {
    expect(validatePostmanCollection(collection)).toBe('2.1')
    expect(() =>
      validatePostmanCollection({
        info: collection.info,
        item: [{ request: { method: 123 } }],
      }),
    ).toThrow('official Postman schema')
    expect(() =>
      validatePostmanCollection({
        ...collection,
        info: { ...collection.info, schema: 'file:///tmp/collection.json' },
      }),
    ).toThrow('schema identifier')
  })
  test('imports nested requests and saved responses with source diagnostics and redacted credentials', async () => {
    const prepared = preparePostmanImport(collection)
    expect(stableJson(prepared.collection)).not.toContain('super-secret-token')
    expect(stableJson(prepared.collection)).not.toContain(
      '/private/never-read.txt',
    )
    expect(prepared.origins.map((origin) => origin.pointer)).toEqual([
      '/item/0/item/0',
      '/item/0/item/1',
    ])
    expect(prepared.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(
      expect.arrayContaining([
        'POSTMAN_AUTH_PLACEHOLDERS',
        'POSTMAN_SCRIPTS_DROPPED',
        'POSTMAN_DISABLED_FIELD_DROPPED',
        'POSTMAN_LOCAL_FILE_DROPPED',
      ]),
    )
    expect(collection.event).toHaveLength(1)
    const canonical = await Effect.runPromise(
      canonicalizeSpecification({ content: JSON.stringify(collection) }),
    )
    expect(canonical.provenance.contractCompleteness).toBe('inferred')
    expect(canonical.operations.map((operation) => operation.path)).toEqual([
      '/files',
      '/pets',
    ])
    expect(stableJson(canonical.document)).not.toContain('super-secret-token')
    expect(
      canonical.operations
        .find((operation) => operation.path === '/pets')
        ?.parameters.some((parameter) => parameter.name === 'disabled'),
    ).toBe(false)
    const serialized = serializeCanonicalOpenApi(canonical)
    expect(JSON.parse(serialized.json)).toEqual(parse(serialized.yaml))
    expect(serialized.document['x-specemit-provenance']).toBeUndefined()
  })
  test('exports deterministic schema-valid collections with semantic round trips', async () => {
    const canonical = await Effect.runPromise(
      canonicalizeSpecification({ content: JSON.stringify(fixture) }),
    )
    const first = await Effect.runPromise(exportPostman(canonical))
    const second = await Effect.runPromise(exportPostman(canonical))
    expect(first).toEqual(second)
    expect(first.collection).toEqual(
      await Bun.file(
        new URL(
          '../../../../fixtures/artifact-workflows/golden/postman.json',
          import.meta.url,
        ),
      ).json(),
    )
    expect(validatePostmanCollection(first.collection)).toBe('2.1')
    const imported = await Effect.runPromise(
      canonicalizeSpecification({ content: stableJson(first.collection) }),
    )
    expect(
      imported.operations.map(
        (operation) => `${operation.method} ${operation.path}`,
      ),
    ).toEqual(
      canonical.operations.map(
        (operation) => `${operation.method} ${operation.path}`,
      ),
    )
    expect(first.manifest.files).toHaveLength(1)
    expect(
      first.diagnostics.some(
        (diagnostic) =>
          diagnostic.code === 'POSTMAN_COOKIE_PARAMETER_LIMITATION',
      ),
    ).toBe(true)
  })
  test('rejects unknown converter configuration', async () => {
    const canonical = await Effect.runPromise(
      canonicalizeSpecification({ content: JSON.stringify(fixture) }),
    )
    await expect(
      Effect.runPromise(
        exportPostman(canonical, JSON.parse('{"output":"/private/output"}')),
      ),
    ).rejects.toThrow('Unknown or invalid')
  })
})

test('uploaded collection sync is deterministic, preserves inert custom content and reviews removals', async () => {
  const { syncPostmanCollection } = await import('../postman')
  const canonical = await Effect.runPromise(
    canonicalizeSpecification({ content: JSON.stringify(fixture) }),
  )
  const exported = await Effect.runPromise(exportPostman(canonical))
  const current = structuredClone(exported.collection)
  current.event = [
    {
      listen: 'test',
      script: {
        type: 'text/javascript',
        exec: ['throw new Error("must never execute")'],
      },
    },
  ]
  ;(current.item as unknown[]).push({
    id: 'custom-retained-id',
    name: 'User request',
    request: { method: 'GET', url: 'https://api.example.test/retired' },
    event: [
      { listen: 'prerequest', script: { exec: ['console.log("inert")'] } },
    ],
  })
  const input = { content: stableJson(current) }
  const synced = await Effect.runPromise(
    syncPostmanCollection(canonical, input),
  )
  const repeated = await Effect.runPromise(
    syncPostmanCollection(canonical, input),
  )
  expect(synced.collection).toEqual(repeated.collection)
  expect(synced.collection.event).toEqual(current.event)
  expect(
    (synced.collection.item as unknown[]).some(
      (item) =>
        (
          item as {
            /**
             * Id retained by the postman conversion contract.
             */
            id?: string
          }
        ).id === 'custom-retained-id',
    ),
  ).toBe(true)
  expect(
    synced.changes.some(
      (change) =>
        change.name === 'User request' &&
        change.kind !== 'removed' &&
        change.customContent.includes('event'),
    ),
  ).toBe(true)
  expect(synced.manifest.options.collectionRawSha256).toMatch(/^[a-f0-9]{64}$/)
  expect(
    (
      await Effect.runPromise(
        syncPostmanCollection(canonical, {
          content: stableJson(synced.collection),
        }),
      )
    ).collection,
  ).toEqual(synced.collection)
  const removing = await Effect.runPromise(
    syncPostmanCollection(canonical, input, { deleteOrphanedRequests: true }),
  )
  expect(
    removing.changes.some(
      (change) => change.name === 'User request' && change.kind === 'removed',
    ),
  ).toBe(true)
  expect(current.event).toHaveLength(1)
}, 120_000)
