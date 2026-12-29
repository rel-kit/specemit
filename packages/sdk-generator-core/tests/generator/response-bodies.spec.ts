/**
 * Regression for how the generated SDK decodes response bodies (issue #43).
 * An empty body under a JSON content type threw a raw `SyntaxError` for every
 * status but 204, unparseable JSON threw the same error without status or
 * URL, and XML, NDJSON, form-encoded and untyped bodies came back as `null`.
 *
 * The spec generates the SDK for `response-body-by-media-type.json` and calls
 * it against a stubbed `fetch`. An empty body resolves to `undefined` and is
 * not a validation failure (an operation without a response body keeps
 * resolving to `null`); unparseable JSON on a success status rejects with
 * `ResponseParseError`, an `ApiError` carrying status, URL and the raw text;
 * text-like media types resolve to the text; a body without a content type is
 * parsed as JSON when possible and returned as text otherwise.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  recordingSdk,
  settle,
  withRuntimeSdk,
  type ReportsSdk,
} from './runtime-harness'

/** Fixture with JSON, XML and bodiless success responses. */
const fixture = 'response-body-by-media-type.json'

/** Header set of a response that declares JSON. */
const json = { 'Content-Type': 'application/json' }

/**
 * Build a body without a `Content-Type`; a string body would get `text/plain`.
 * @param text - Body text.
 * @returns The text as bytes.
 */
const untyped = (text: string) => new TextEncoder().encode(text)

it.live(
  'resolves an empty body to undefined instead of throwing',
  () =>
    withRuntimeSdk<ReportsSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const { sdk } = recordingSdk(module, ({ method }) =>
          method === 'POST'
            ? new Response('', { status: 201, headers: json })
            : new Response(null, { status: 200, headers: json }),
        )
        const empty = { value: undefined, error: undefined }
        expect(yield* settle(() => sdk.reports.getReport())).toEqual(empty)
        expect(
          yield* settle(() => sdk.reports.createReport({ body: {} })),
        ).toEqual(empty)
        expect(yield* settle(() => sdk.client.head('/reports'))).toEqual(empty)
        // An operation without a response body resolves to null, as before.
        expect(yield* settle(() => sdk.reports.checkReport())).toEqual({
          value: null,
          error: undefined,
        })
      }),
    ),
  60_000,
)

it.live(
  'raises the SDK error with status, URL and raw text for unparseable JSON',
  () =>
    withRuntimeSdk<ReportsSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const text = 'Logged in user session: 1'
        const { sdk } = recordingSdk(module, ({ method }) =>
          method === 'POST'
            ? new Response(text, { status: 500, headers: json })
            : new Response(text, { status: 200, headers: json }),
        )
        const { error } = yield* settle(() => sdk.reports.getReport())
        expect(error).toBeInstanceOf(module.ResponseParseError)
        expect(error).toBeInstanceOf(module.ApiError)
        expect(error?.name).toBe('ResponseParseError')
        expect(error?.status).toBe(200)
        expect(error?.url).toBe('https://example.test/reports')
        expect(error?.body).toBe(text)
        expect(error?.cause).toBeInstanceOf(SyntaxError)
        // An error status keeps being a plain ApiError with the raw text.
        const failed = yield* settle(() =>
          sdk.reports.createReport({ body: {} }),
        )
        expect(failed.error).toBeInstanceOf(module.ApiError)
        expect(failed.error).not.toBeInstanceOf(module.ResponseParseError)
        expect([failed.error?.status, failed.error?.body]).toEqual([500, text])
      }),
    ),
  60_000,
)

it.live(
  'returns text for text-like media types and sniffs an untyped body',
  () =>
    withRuntimeSdk<ReportsSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const bodies: Record<string, Response> = {
          '/reports/feed': new Response('<feed/>', {
            headers: { 'Content-Type': 'application/xml; charset=utf-8' },
          }),
          '/events': new Response('{"a":1}\n{"a":2}\n', {
            headers: { 'Content-Type': 'application/x-ndjson' },
          }),
          '/form': new Response('a=1&b=2', {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          }),
          '/untyped-json': new Response(untyped('{"id":7}')),
          '/untyped-text': new Response(untyped('plain words')),
          '/archive': new Response(untyped('PK'), {
            headers: { 'Content-Type': 'application/x-tar' },
          }),
        }
        const { sdk } = recordingSdk(
          module,
          ({ url }) => bodies[new URL(url).pathname] ?? new Response(null),
        )
        const get = (path: string) => Effect.promise(() => sdk.client.get(path))
        expect(yield* Effect.promise(() => sdk.reports.getFeed())).toBe(
          '<feed/>',
        )
        expect(yield* get('/events')).toBe('{"a":1}\n{"a":2}\n')
        expect(yield* get('/form')).toBe('a=1&b=2')
        expect(yield* get('/untyped-json')).toEqual({ id: 7 })
        expect(yield* get('/untyped-text')).toBe('plain words')
        // Any other media type is kept as bytes instead of being dropped.
        expect(yield* get('/archive')).toBeInstanceOf(Blob)
      }),
    ),
  60_000,
)
