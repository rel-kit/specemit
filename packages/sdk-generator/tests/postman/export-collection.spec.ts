/**
 * Spec for the shape of an exported collection (issue 52), from
 * `export-two-tags-trailing-slash.json`: a server URL ending in `/` gave
 * `{{baseUrl}}//path`, an operation with two tags was written once per tag
 * folder, a `summary` ending in a line break became the request name, and
 * the variables the collection's `auth` refers to were not declared.
 * `export-root-server-url.json` has the server URL `/`, which must not leave
 * `{{baseUrl}}` as `/` in front of `/pets`.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { isRecord, record } from '../../src/generator/artifact-workflows/core'
import { exportPostman } from '../../src/generator/artifact-workflows/postman'
import type { JsonObject } from '../../src/generator/artifact-workflows/types'
import { canonicalizeFixture } from './postman-harness'

/** The collection exported from the fixture with the `Tags` folder strategy. */
const exported = canonicalizeFixture(
  'export-two-tags-trailing-slash.json',
).pipe(
  Effect.flatMap((canonical) =>
    exportPostman(canonical, { folderStrategy: 'Tags' }),
  ),
  Effect.map((result) => result.collection),
)

/**
 * List the requests of a collection with the folder that holds each.
 * @param node - Collection or folder.
 * @param folder - Name of the folder being read; empty at the top.
 * @returns `folder/request name` for every request, in document order.
 */
const requestsOf = (node: JsonObject, folder = ''): string[] =>
  (Array.isArray(node.item) ? node.item : []).flatMap((child) => {
    if (!isRecord(child)) return []
    return Array.isArray(child.item)
      ? requestsOf(child, String(child.name))
      : [`${folder}/${String(child.name)}`]
  })

it.live(
  'writes an operation with two tags once, under its first tag, with a trimmed name',
  () =>
    Effect.gen(function* () {
      expect(requestsOf(yield* exported)).toEqual([
        'Albums/Get Several Albums',
        'Library/Get Saved Albums',
      ])
    }),
  60_000,
)

it.live(
  'keeps no trailing slash in the base URL',
  () =>
    Effect.gen(function* () {
      const variables = (yield* exported).variable
      expect(Array.isArray(variables) ? variables[0] : undefined).toEqual({
        key: 'baseUrl',
        type: 'string',
        value: 'https://api.example.test/v1',
      })
    }),
  60_000,
)

it.live(
  'declares the variables its authentication refers to with empty values',
  () =>
    Effect.gen(function* () {
      const collection = yield* exported
      expect(JSON.stringify(record(collection.auth))).toContain(
        '{{bearerToken}}',
      )
      expect(collection.variable).toContainEqual({
        key: 'bearerToken',
        type: 'string',
        value: '',
      })
    }),
  60_000,
)

it.live(
  'writes one slash between the base URL and the path when the server is /',
  () =>
    Effect.gen(function* () {
      const canonical = yield* canonicalizeFixture(
        'export-root-server-url.json',
      )
      const { collection } = yield* exportPostman(canonical, {
        folderStrategy: 'Tags',
      })
      // Postman joins the host `{{baseUrl}}` and the path `pets` with one slash.
      expect(JSON.stringify(collection)).toContain(
        '"url":{"path":["pets"],"host":["{{baseUrl}}"]',
      )
      expect(collection.variable).toContainEqual({
        key: 'baseUrl',
        type: 'string',
        value: '',
      })
    }),
  60_000,
)
