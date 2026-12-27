import assert from 'node:assert/strict'
import path from 'node:path'
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Ref from 'effect/Ref'
import {
  artifactProgram,
  canonicalizeSpecification,
} from '@specemit/sdk-generator/node'
import { record } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import { VerificationHarnessService } from '../packages/sdk-generator/scripts/verification-harness.service'
import petstore from '@specemit/sdk-generator/fixtures/petstore-v3.json'

/**
 * Supply inert fixture credentials and a local binary file to a private collection copy.
 * @param items - Collection folders or requests, recursively traversed in collection order.
 * @returns The number of leaf requests configured; executable input remains the trusted fixture.
 */
const configure = (items: unknown): number => {
  if (!Array.isArray(items)) return 0
  let count = 0
  for (const value of items) {
    const item = record(value)
    if (item.item) {
      count += configure(item.item)
      continue
    }
    count++
    const request = record(item.request)
    if (record(request.body).mode === 'file')
      record(request.body).file = { src: 'pet.png' }
    const auth = record(request.auth)
    if (auth.type === 'oauth2')
      auth.oauth2 = [
        ...(Array.isArray(auth.oauth2) ? auth.oauth2 : []),
        { key: 'accessToken', value: 'newman-test', type: 'string' },
      ]
  }
  return count
}

/**
 * Execute all generated Petstore requests against an invocation-owned loopback API.
 * @returns Lazy verified completion, finalizing Newman, the API and temporary files on every outcome.
 * @remarks Only the repository's trusted fixture is executable; uploaded collection scripts never enter this verifier.
 */
const main = Effect.scoped(
  Effect.gen(function* () {
    const harness = yield* VerificationHarnessService
    const fs = yield* FileSystem.FileSystem
    const directory = yield* harness.temporaryDirectory(
      'specemit-postman-runtime-',
    )
    const received = yield* Ref.make<string[]>([])
    const failures = yield* Ref.make<string[]>([])
    const api = yield* Effect.acquireRelease(
      Effect.sync(() =>
        Bun.serve({
          port: 0,
          hostname: '127.0.0.1',

          /**
           * Check request bytes at Bun's HTTP Promise boundary using invocation-owned state.
           * @param request - Generated Postman request directed to this loopback fixture.
           * @returns A response accepted by Newman, or an assertion diagnostic with status 422.
           */

          fetch: (request) =>
            Effect.runPromise(
              Effect.gen(function* () {
                const url = new URL(request.url)
                const body = yield* Effect.tryPromise(() => request.text())
                yield* Ref.update(received, (previous) => [
                  ...previous,
                  `${request.method} ${url.pathname}`,
                ])
                return yield* Effect.try(() => {
                  assert(url.pathname.startsWith('/api/v3/'))
                  if (url.pathname.endsWith('/uploadImage')) {
                    assert.equal(
                      request.headers.get('content-type'),
                      'application/octet-stream',
                    )
                    assert.equal(body, 'pet image fixture')
                  } else if (body) {
                    assert.equal(
                      request.headers.get('content-type'),
                      'application/json',
                    )
                    const value = JSON.parse(body)
                    if (url.pathname === '/api/v3/pet') {
                      assert.equal(value.name, 'doggie')
                      assert.equal(value.category.name, 'Dogs')
                      assert(Array.isArray(value.photoUrls))
                      assert(Array.isArray(value.tags))
                    }
                  }
                  if (url.pathname === '/api/v3/pet/findByStatus')
                    assert.equal(url.searchParams.get('status'), 'available')
                  if (url.pathname === '/api/v3/store/inventory')
                    assert.equal(request.headers.get('api_key'), 'newman-test')
                  return Response.json({
                    id: 10,
                    name: 'doggie',
                    photoUrls: [],
                  })
                }).pipe(
                  Effect.catch((error) =>
                    Ref.update(failures, (previous) => [
                      ...previous,
                      String(error),
                    ]).pipe(
                      Effect.as(
                        Response.json(
                          { error: 'Invalid generated request' },
                          { status: 422 },
                        ),
                      ),
                    ),
                  ),
                )
              }),
            ),
        }),
      ),
      (api) => Effect.sync(() => api.stop(true)),
    )
    const source = JSON.stringify({
      ...petstore,
      servers: [{ url: `${api.url.origin}/api/v3` }],
    })
    const canonical = yield* canonicalizeSpecification({ content: source })
    const artifact = yield* artifactProgram({
      action: 'postman-export',
      source: { content: source },
    })
    assert(artifact.kind === 'artifact' && artifact.collection)
    const collection = structuredClone(artifact.collection)
    assert.equal(configure(collection.item), 19)
    collection.event = [
      {
        listen: 'test',
        script: {
          type: 'text/javascript',
          exec: [
            'pm.test("Generated request accepted", () => pm.response.to.have.status(200));',
          ],
        },
      },
    ]
    yield* fs.writeFileString(
      path.join(directory, 'collection.json'),
      JSON.stringify(collection),
    )
    yield* fs.writeFileString(
      path.join(directory, 'pet.png'),
      'pet image fixture',
    )
    yield* harness.run(
      [
        'bunx',
        'newman@6.2.1',
        'run',
        path.join(directory, 'collection.json'),
        '--working-dir',
        directory,
        '--env-var',
        'apiKey=newman-test',
        '--timeout-request',
        '10000',
        '--reporters',
        'cli',
      ],
      directory,
    )
    assert.deepEqual(yield* Ref.get(failures), [])
    const requests = yield* Ref.get(received)
    assert.equal(requests.length, 19)
    for (const operation of canonical.operations) {
      const pattern = new RegExp(
        `^${operation.method} /api/v3${operation.path.replace(/\{[^}]+\}/g, '[^/]+')}$`,
      )
      assert(
        requests.some((request) => pattern.test(request)),
        `${operation.operationId} did not reach the API`,
      )
    }
    yield* Effect.logInfo(
      'Petstore: all 19 generated requests passed in Newman, including bodies, uploads, parameters and auth',
    )
  }),
)

BunRuntime.runMain(
  main.pipe(
    Effect.provide(
      Layer.merge(VerificationHarnessService.layer, BunFileSystem.layer),
    ),
  ),
)
