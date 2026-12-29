/**
 * Regression for the request media type of the generated SDK (issue #46). A
 * JSON body whose media type is not `application/json` used to be sent as
 * `application/json`, and an operation that lists several request media types
 * (a Kubernetes PATCH lists five patch types) gave no hint of the others.
 *
 * The spec generates the SDK for `request-body-several-media-types.json`,
 * calls it against a recording `fetch` and reads the `Content-Type` sent:
 * `application/json` when the operation lists it, then merge patch, then
 * another JSON type with JSON Patch last (its body is an array), and whatever
 * the caller passes for one call. It also reads the generated TSDoc, which
 * offers a header only for the other JSON types and names the rest as
 * accepted by the API.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  recordingSdk,
  withRuntimeSdk,
  type ConfigMapsSdk,
  type Resolved,
  type RuntimeSdkModule,
} from './runtime-harness'

/** Fixture whose operations list several request media types, or one JSON variant. */
const fixture = 'request-body-several-media-types.json'

/** Generated resource file of the `configmaps` tag. */
const resourceFile = 'resources/configmaps/configmaps.ts'

/**
 * Run calls on a new client and collect the content types they send.
 * @param module - Imported generated module.
 * @param calls - Starts the calls on the client.
 * @returns A lazy Effect yielding each request's `Content-Type`, in order.
 */
const contentTypes = (
  module: RuntimeSdkModule<ConfigMapsSdk>,
  calls: (sdk: ConfigMapsSdk) => ReadonlyArray<Promise<Resolved>>,
) =>
  Effect.promise(async () => {
    const { sdk, requests } = recordingSdk(
      module,
      () => new Response(null, { status: 204 }),
    )
    await Promise.all(calls(sdk))
    return requests.map(({ headers }) => headers.get('Content-Type'))
  })

it.live(
  'sends the declared media type by default and the caller’s when given',
  () =>
    withRuntimeSdk<ConfigMapsSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const input = { name: 'settings', body: { data: { mode: 'dark' } } }
        const strategic = 'application/strategic-merge-patch+json'
        const sent = yield* contentTypes(module, (sdk) => [
          sdk.configmaps.patchConfigMap(input),
          sdk.configmaps.patchConfigMap(input, {
            headers: { 'Content-Type': strategic },
          }),
          sdk.configmaps.replaceConfigMap(input),
          sdk.configmaps.createConfigMap(input),
          sdk.configmaps.patchConfigMapStatus(input),
          sdk.configmaps.replaceConfigMapStatus(input),
        ])
        expect(sent).toEqual([
          'application/merge-patch+json',
          strategic,
          'application/json',
          'application/vnd.api+json',
          'application/strategic-merge-patch+json',
          'application/json-patch+json',
        ])
      }),
    ),
  60_000,
)

it.live(
  'names the other accepted media types in the method documentation',
  () =>
    withRuntimeSdk<ConfigMapsSdk>(fixture, ({ source }) =>
      Effect.sync(() => {
        const resource = source(resourceFile)
        expect(resource).toContain(
          'Sends the request body as `application/merge-patch+json`. To send the same JSON body as `application/json-patch+json`, `application/strategic-merge-patch+json`, pass that `Content-Type` header in `options.headers`. The API also accepts `application/apply-patch+yaml`, which this method does not produce.',
        )
        expect(resource).toContain(
          'Sends the request body as `application/json`. The API also accepts `application/xml`, which this method does not produce.',
        )
        expect(resource).not.toContain('JSON body as `application/xml`')
        expect(resource).not.toContain(
          'Sends the request body as `application/vnd.api+json`',
        )
      }),
    ),
  60_000,
)
