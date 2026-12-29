/**
 * Regression for redirect handling in the generated SDK (issue #45). The
 * transport used `redirect: 'manual'` for every request and every 3xx threw,
 * including for operations that declare nothing but a redirect.
 *
 * The spec generates the SDK for `redirect-declared-by-operation.json` and
 * calls it against a recording `fetch`. The default mode `follow` is passed
 * to the transport and the followed response is returned. With `manual`, on
 * the client or for one call, a 3xx status the operation declares resolves to
 * a `RedirectResult` with the `Location`; a 3xx the operation does not declare
 * still rejects with `ApiError`. Only an operation that declares a redirect
 * gets the overload that adds `RedirectResult` to its return type.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  recordingSdk,
  settle,
  withRuntimeSdk,
  type FilesSdk,
} from './runtime-harness'

/** Fixture with one operation that declares 302 and one that does not. */
const fixture = 'redirect-declared-by-operation.json'

/** Where the stubbed server redirects to. */
const location = 'https://cdn.example.test/archive.tar.gz'

/**
 * Answer the way a server does when the client does not follow redirects.
 * @returns A 302 response with a `Location` header.
 */
const found = () =>
  new Response(null, { status: 302, headers: { Location: location } })

it.live(
  'follows redirects by default and returns the followed response',
  () =>
    withRuntimeSdk<FilesSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const { sdk, requests } = recordingSdk(module, () =>
          Response.json({ name: 'archive.tar.gz' }),
        )
        const followed = yield* settle(() => sdk.files.downloadArchive())
        expect(followed).toEqual({
          value: { name: 'archive.tar.gz' },
          error: undefined,
        })
        expect(requests[0]?.redirect).toBe('follow')
        // A 3xx that reaches the SDK under `follow` is still an error.
        const stuck = recordingSdk(module, found)
        const { error } = yield* settle(() => stuck.sdk.files.downloadArchive())
        expect(error).toBeInstanceOf(module.ApiError)
        expect(error?.status).toBe(302)
      }),
    ),
  60_000,
)

it.live(
  'returns the Location for a declared 3xx under manual and throws otherwise',
  () =>
    withRuntimeSdk<FilesSdk>(fixture, ({ module, source }) =>
      Effect.gen(function* () {
        const perCall = recordingSdk(module, found)
        const handed = yield* settle(() =>
          perCall.sdk.files.downloadArchive({}, { redirect: 'manual' }),
        )
        expect(perCall.requests[0]?.redirect).toBe('manual')
        expect(handed.error).toBeUndefined()
        expect(handed.value).toBeInstanceOf(module.RedirectResult)
        expect(handed.value).toEqual({
          status: 302,
          location,
          url: 'https://example.test/files/archive',
        })
        const manual = recordingSdk(module, found, { redirect: 'manual' })
        const declared = yield* settle(() => manual.sdk.files.downloadArchive())
        expect(declared.value).toBeInstanceOf(module.RedirectResult)
        const undeclared = yield* settle(() =>
          manual.sdk.files.getFile({ id: 'a' }),
        )
        expect(manual.requests.map(({ redirect }) => redirect)).toEqual([
          'manual',
          'manual',
        ])
        expect(undeclared.error).toBeInstanceOf(module.ApiError)
        expect(undeclared.error?.status).toBe(302)
        const resource = source('resources/files/files.ts')
        expect(resource).toContain(
          "downloadArchive(input: DownloadArchiveInput, options: RequestOptions & { redirect: 'manual' }): Promise<DownloadArchiveResponse | RedirectResult>;",
        )
        expect(resource).toContain(
          'async getFile(input: GetFileInput, options: RequestOptions = {}): Promise<GetFileResponse> {',
        )
      }),
    ),
  60_000,
)
