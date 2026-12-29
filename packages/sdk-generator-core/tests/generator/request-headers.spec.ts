/**
 * Regression for the `Accept` and `Content-Type` request headers of the
 * generated SDK (issue #44). Every request used to send
 * `Accept: application/json`, whatever the operation produces, and a
 * `Content-Type` passed by the caller was overwritten after the headers had
 * been merged.
 *
 * The spec generates the SDK for `response-body-by-media-type.json`, calls it
 * against a recording `fetch` and reads the headers that were sent. `Accept`
 * lists the media types of the operation's success responses with JSON first,
 * and is any type when the operation declares none. For `Accept` a per-call
 * header wins, then a client header, then the operation's. `Content-Type` is
 * decided by the request body; only a per-call header replaces it, and a
 * client header applies just to a request without a body.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  recordingSdk,
  withRuntimeSdk,
  type ReportsSdk,
  type Resolved,
  type RuntimeConfig,
  type RuntimeSdkModule,
  type SentRequest,
} from './runtime-harness'

/** Fixture whose operations declare JSON, several media types, or none. */
const fixture = 'response-body-by-media-type.json'

/**
 * Run calls on a new client and collect the requests they send.
 * @param module - Imported generated module.
 * @param calls - Starts the calls on the client.
 * @param config - Client options besides the base URL and transport.
 * @returns A lazy Effect yielding the recorded requests, in order.
 */
const sent = (
  module: RuntimeSdkModule<ReportsSdk>,
  calls: (sdk: ReportsSdk) => ReadonlyArray<Promise<Resolved>>,
  config: Omit<RuntimeConfig, 'baseUrl' | 'fetch'> = {},
) =>
  Effect.promise(async (): Promise<ReadonlyArray<SentRequest>> => {
    const { sdk, requests } = recordingSdk(
      module,
      () => new Response(null, { status: 204 }),
      config,
    )
    await Promise.all(calls(sdk))
    return requests
  })

it.live(
  'builds Accept from the media types the operation declares',
  () =>
    withRuntimeSdk<ReportsSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const requests = yield* sent(module, (sdk) => [
          sdk.reports.getReport(),
          sdk.reports.getFeed(),
          sdk.reports.ping(),
          sdk.client.get('/raw'),
        ])
        expect(requests.map(({ headers }) => headers.get('Accept'))).toEqual([
          'application/json',
          'application/json, application/problem+json, application/xml',
          '*/*',
          'application/json, */*;q=0.8',
        ])
      }),
    ),
  60_000,
)

it.live(
  'lets a per-call header win, and a client Content-Type only without a body',
  () =>
    withRuntimeSdk<ReportsSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const patch = 'application/merge-patch+json'
        const perCall = yield* sent(module, (sdk) => [
          sdk.reports.createReport({ body: {} }),
          sdk.reports.createReport(
            { body: {} },
            { headers: { 'content-type': patch, Accept: 'text/csv' } },
          ),
        ])
        expect(
          perCall.map(({ headers }) => [
            headers.get('Content-Type'),
            headers.get('Accept'),
          ]),
        ).toEqual([
          ['application/json', 'application/json'],
          [patch, 'text/csv'],
        ])
        expect(perCall[1]?.body).toBe('{}')
        // Client headers: Accept applies to every call, Content-Type only to
        // a request whose body does not decide it.
        const fromClient = yield* sent(
          module,
          (sdk) => [
            sdk.reports.createReport({ body: {} }),
            sdk.reports.ping(),
            sdk.reports.ping({}, { headers: { Accept: 'text/plain' } }),
          ],
          { globalHeaders: { 'Content-Type': patch, accept: 'text/csv' } },
        )
        expect(
          fromClient.map(({ headers }) => [
            headers.get('Content-Type'),
            headers.get('Accept'),
          ]),
        ).toEqual([
          ['application/json', 'text/csv'],
          [patch, 'text/csv'],
          [patch, 'text/plain'],
        ])
      }),
    ),
  60_000,
)
