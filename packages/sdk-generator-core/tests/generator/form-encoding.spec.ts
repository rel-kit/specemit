/**
 * Regression for how the generated SDK serializes form-urlencoded bodies and
 * query parameters (issue #41). Nested values used to be sent as
 * `[object Object]`, the media type's `encoding` object was ignored, and a
 * query object declared `style: form, explode: true` was sent in bracket
 * notation.
 *
 * The spec generates the SDK for `form-body-follows-encoding.json`, calls the
 * generated methods against a recording `fetch` and compares the body and the
 * query string that were sent. `deepObject` gives brackets (arrays with their
 * index), `form` with `explode` repeats an array's key and spreads an object's
 * own keys, `form` without `explode` joins with commas (or the delimiter of
 * `pipeDelimited`), and a nested object without a declared encoding falls back
 * to brackets. A parameter is matched to its declaration by its name on the
 * wire, so `user_ids` and `filter[status]` keep their encoding. Raw `sdk.client` calls
 * carry no declaration and keep bracket notation for objects.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  recordingSdk,
  withRuntimeSdk,
  type CustomersSdk,
} from './runtime-harness'

/** Fixture whose operations declare each `style` and `explode` combination. */
const fixture = 'form-body-follows-encoding.json'

/**
 * Answer every request with an empty 204.
 * @returns The response the stubbed transport resolves with.
 */
const noContent = () => new Response(null, { status: 204 })

it.live(
  'sends a form body in the notation its encoding declares',
  () =>
    withRuntimeSdk<CustomersSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const { sdk, requests } = recordingSdk(module, noContent)
        yield* Effect.promise(() =>
          sdk.customers.createCustomer({
            body: {
              email: 'a@b.co',
              address: { city: 'Riyadh' },
              metadata: { order_id: '6735' },
              expand: ['sources', 'tax'],
              labels: ['new', 'vip'],
              scopes: ['read', 'write'],
              shipping: { name: 'Ali', address: { line1: 'King Fahd Rd' } },
            },
          }),
        )
        const [request] = requests
        expect(request?.body).toBeInstanceOf(URLSearchParams)
        expect(decodeURIComponent(String(request?.body))).toBe(
          [
            'email=a@b.co',
            'address[city]=Riyadh',
            'metadata[order_id]=6735',
            'expand[0]=sources&expand[1]=tax',
            'labels=new&labels=vip',
            'scopes=read,write',
            // No encoding declared for `shipping`: brackets, never [object Object].
            'shipping[name]=Ali&shipping[address][line1]=King+Fahd+Rd',
          ].join('&'),
        )
        expect(request?.headers.get('Content-Type')).toBe(
          'application/x-www-form-urlencoded',
        )
      }),
    ),
  60_000,
)

it.live(
  'sends query parameters in their declared style',
  () =>
    withRuntimeSdk<CustomersSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const { sdk, requests } = recordingSdk(module, noContent)
        yield* Effect.promise(() =>
          sdk.customers.listCustomers({
            expand: ['data.sources', 'data.tax'],
            created: { gte: 1, lt: 9 },
            filter: { status: 'active', plan: 'pro' },
            ids: [1, 2],
            tags: ['a', 'b'],
            sort: ['name', 'age'],
            limit: 5,
            userIds: [7, 8],
            filterStatus: ['open', 'held'],
            range: { min: 1, max: 9 },
            points: [{ x: 1 }, { x: 2 }],
          }),
        )
        yield* Effect.promise(() =>
          sdk.client.get('/raw', { query: { filter: { a: 1 }, ids: [1, 2] } }),
        )
        const [declared, raw] = requests.map((request) =>
          decodeURIComponent(new URL(request.url).search),
        )
        expect(declared).toBe(
          [
            '?expand[0]=data.sources&expand[1]=data.tax',
            'created[gte]=1&created[lt]=9',
            // `form` with `explode: true` spreads the object's own keys.
            'status=active&plan=pro',
            'ids=1,2',
            'tags=a&tags=b',
            'sort=name|age',
            'limit=5',
            // Names that change under camelCase keep their declared encoding.
            'user_ids=7,8',
            'filter[status]=open|held',
            // A non-exploded object joins names and values with the delimiter.
            'range=min|1|max|9',
            // A nested item of a non-exploded list is sent as JSON text.
            'points={"x":1},{"x":2}',
          ].join('&'),
        )
        expect(raw).toBe('?filter[a]=1&ids=1&ids=2')
      }),
    ),
  60_000,
)
