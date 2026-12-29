/**
 * Regression for a request body declared only under the any-type media range
 * (issue 59). Kubernetes declares 241 PUT and POST bodies this way; the SDK
 * sent the object as binary with a wildcard `Content-Type`, which is not a
 * type a server can parse.
 *
 * The spec generates the SDK for `request-body-only-wildcard.json` and calls
 * it against a recording `fetch`: an object body must be sent as JSON under
 * `application/json`, while a `format: binary` body under the same range is
 * still generated as a binary upload.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { recordingSdk, withRuntimeSdk, type PodsSdk } from './runtime-harness'

/** Fixture whose bodies are declared only under the any-type range. */
const fixture = 'request-body-only-wildcard.json'

it.live(
  'sends an object body declared under a wildcard as JSON',
  () =>
    withRuntimeSdk<PodsSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const { sdk, requests } = recordingSdk(
          module,
          () => new Response(null, { status: 204 }),
        )
        yield* Effect.promise(() =>
          sdk.pods.replacePod({ name: 'web', body: { image: 'nginx' } }),
        )
        const [request] = requests
        expect(request?.method).toBe('PUT')
        expect(request?.headers.get('Content-Type')).toBe('application/json')
        expect(request?.body).toBe('{"image":"nginx"}')
      }),
    ),
  60_000,
)

it.live(
  'keeps a binary body declared under a wildcard as a binary upload',
  () =>
    withRuntimeSdk<PodsSdk>(fixture, ({ source }) =>
      Effect.sync(() => {
        const resource = source('resources/pods/pods.ts')
        const [replace = '', upload = ''] = resource.split(
          'async uploadPodLog(',
        )
        expect(replace).not.toContain("requestType: 'binary'")
        expect(upload).toContain("requestType: 'binary'")
        expect(resource).not.toContain('The API also accepts')
      }),
    ),
  60_000,
)
