/**
 * Postman export of contracts the converter used to reject (issue #17).
 * `path-item-empty-servers.yaml` has a path-level `servers: []`, which made
 * `openapi-to-postmanv2` read `servers[0].variables` and crash; the export
 * now drops the empty override and the request keeps the document server.
 * The other tests drive `convertCollection` with a stand-in converter to
 * check that a failure carries the converter's reason and the JSON Pointer
 * of the one path item that still fails on its own.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import {
  convertCollection,
  dropEmptyServerOverrides,
  type ConversionStart,
} from '@specemit/sdk-generator-postman/generator/artifact-workflows/postman-conversion'
import { stableJson } from '../../src/generator/artifact-workflows/core'
import { exportPostman } from '../../src/generator/artifact-workflows/postman'
import { loadCanonical } from '../platform/platform-harness'

/** Three path items; the stand-in converter rejects any document holding `/b~c`. */
const document = { paths: { '/a': {}, '/b~c': {}, '/d': {} } }

/**
 * A converter stand-in that fails while the named path is present.
 * @param failingPath - Path key that makes the conversion fail; `undefined` fails every document.
 * @returns A conversion start reporting `boom` through the callback.
 */
const failingOn =
  (failingPath: string | undefined): ConversionStart =>
  (data) =>
  (callback) => {
    const paths = Object.keys(data.paths ?? {})
    if (failingPath === undefined || paths.includes(failingPath))
      return callback({ message: 'boom' })
    callback(null, {
      result: true,
      output: [{ type: 'collection', data: { item: paths } }],
    })
  }

describe('Postman conversion failures', () => {
  it.live('exports a contract whose path item has an empty servers array', () =>
    Effect.gen(function* () {
      const canonical = yield* loadCanonical('path-item-empty-servers.yaml')
      const result = yield* exportPostman(canonical)
      const collection = stableJson(result.collection)
      expect(collection).toContain('"name": "list Accounts"')
      expect(collection).toContain('"value": "https://api.example.test"')
    }).pipe(Effect.provide(NodeGeneratorPlatform)),
  )

  it('drops only empty path-level servers and reports their pointers', () => {
    const working = {
      paths: {
        '/a/{id}': { servers: [], get: {} },
        '/b': { servers: [{ url: 'https://b.example.test' }] },
      },
    }
    expect(dropEmptyServerOverrides(working)).toEqual([
      '/paths/~1a~1{id}/servers',
    ])
    expect(working.paths['/a/{id}']).toEqual({ get: {} })
    expect(working.paths['/b'].servers).toHaveLength(1)
  })

  it.effect('reports the converter reason and the failing path item', () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        convertCollection(failingOn('/b~c'), document, 'postman-export'),
      )
      expect(error.code).toBe('POSTMAN_CONVERSION_FAILED')
      expect(error.phase).toBe('postman-export')
      expect(error.message).toBe(
        'Postman conversion could not produce a valid collection: boom (while converting /paths/~1b~0c)',
      )
      expect(error.diagnostics[0]?.pointer).toBe('/paths/~1b~0c')
    }),
  )

  it.effect('omits the pointer when no single path item fails alone', () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        convertCollection(failingOn(undefined), { paths: {} }, 'postman-sync'),
      )
      expect(error.message).toBe(
        'Postman conversion could not produce a valid collection: boom',
      )
      expect(error.diagnostics[0]?.pointer).toBeUndefined()
    }),
  )

  it.effect('yields the collection when the converter succeeds', () =>
    Effect.gen(function* () {
      const collection = yield* convertCollection(
        failingOn('/missing'),
        document,
        'postman-export',
      )
      expect(collection).toEqual({ item: ['/a', '/b~c', '/d'] })
    }),
  )
})
