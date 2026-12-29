/**
 * Regression for operations that answer with `text/event-stream` (issue 51).
 * The generated method validated the event text against the JSON schema of
 * the operation and rejected with `ResponseValidationError`. The SDK
 * generated from `event-stream-success-response.json` returns the text as
 * received, still validates a JSON answer of the same operation, says so in
 * the method comment and the README, and the generator names the operations
 * in one warning.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { generateFixture, rendering } from './generated-names-harness'
import {
  recordingSdk,
  settle,
  withRuntimeSdk,
  type ChatSdk,
} from './runtime-harness'

/** Fixture with a JSON-or-stream operation, a stream-only one and a JSON one. */
const fixture = 'event-stream-success-response.json'

/** Body of a two-event stream. */
const events = 'data: {"id":"a"}\n\ndata: [DONE]\n\n'

/**
 * Build a response of one media type.
 * @param body - Body text.
 * @param type - Value of `Content-Type`.
 * @returns A 200 response.
 */
const respond = (body: string, type: string) =>
  new Response(body, { status: 200, headers: { 'Content-Type': type } })

it.live(
  'returns event-stream text without validating it',
  () =>
    withRuntimeSdk<ChatSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const { sdk } = recordingSdk(module, () =>
          respond(events, 'text/event-stream'),
        )
        const streaming = { body: { stream: true } }
        expect(yield* settle(() => sdk.chat.createChat(streaming))).toEqual({
          value: events,
          error: undefined,
          invalid: undefined,
        })
        const only = yield* settle(() => sdk.chat.events.streamEvents())
        expect(only.value).toBe(events)
      }),
    ),
  60_000,
)

it.live(
  'still validates a JSON answer of an operation that can also stream',
  () =>
    withRuntimeSdk<ChatSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        // `throw` turns the mismatch into a rejection; the default only warns.
        const { sdk } = recordingSdk(
          module,
          ({ method }) =>
            method === 'POST'
              ? respond('{"id":"a"}', 'application/json')
              : respond('{"id":1}', 'application/json'),
          { validateResponses: 'throw' },
        )
        const created = yield* settle(() => sdk.chat.createChat({ body: {} }))
        expect(created.value).toEqual({ id: 'a' })
        // The harness files a rejection that carries `issues` under `invalid`.
        const { invalid } = yield* settle(() => sdk.chat.getChat({ id: 'a' }))
        expect(invalid).toBeInstanceOf(module.ResponseValidationError)
      }),
    ),
  60_000,
)

it.live(
  'documents the behavior on the methods and in the README only where it applies',
  () =>
    withRuntimeSdk<ChatSdk>(fixture, ({ source }) =>
      Effect.sync(() => {
        const chat = source('resources/chat/chat.ts')
        const [, createChat = '', getChat = ''] = chat.split('/**')
        expect(createChat).toContain('can answer with `text/event-stream`')
        expect(createChat).toContain("if (typeof response === 'string') return")
        expect(getChat).not.toContain('event-stream')
        expect(getChat).not.toContain('typeof response')
        const events = source('resources/chat/events.ts')
        expect(events).toContain(
          'This operation answers with `text/event-stream`',
        )
        const readme = source('README.md')
        expect(readme).toContain('## Event Streams')
        expect(readme).toContain('`createChat`, `streamEvents`')
      }),
    ),
  60_000,
)

it.live(
  'names the operations in one generation warning',
  () =>
    Effect.gen(function* () {
      const { issues } = yield* generateFixture(fixture)
      const warnings = issues.filter(
        (issue) => issue.code === 'SDK_EVENT_STREAM_NOT_STREAMED',
      )
      expect(
        warnings.map(({ severity, blocking }) => [severity, blocking]),
      ).toEqual([['warning', false]])
      expect(warnings[0]?.message).toContain(
        '2 operations answer with text/event-stream: createChat (POST /chat), streamEvents (GET /chat/events).',
      )
    }).pipe(Effect.provide(rendering)),
  60_000,
)
