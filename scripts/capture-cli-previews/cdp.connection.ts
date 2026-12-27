/**
 * A minimal Chrome DevTools protocol client over the WebSocket global that
 * both Bun and Node provide. `openCdp` connects inside the caller's scope
 * (closing the scope closes the socket) and returns `send`, which issues one
 * command, optionally to a page session, and decodes its reply with the
 * schema given for that command. A pump fiber, also scoped, reads incoming
 * messages from a queue and completes the matching pending request; events are
 * ignored because the program polls page state instead of waiting for events.
 * Every failure, including a reply that does not match its schema and a request
 * that gets no answer within a minute, is a `BrowserFailed` naming the command.
 */
import * as Deferred from 'effect/Deferred'
import * as Effect from 'effect/Effect'
import * as Queue from 'effect/Queue'
import * as Ref from 'effect/Ref'
import * as Schema from 'effect/Schema'
import { BrowserFailed } from './capture.errors'
import type { CdpParams } from './capture.types'
import { ReplyId, replyEnvelope } from './cdp.schemas'

/** A decoded command sender. */
export interface CdpConnection {
  /**
   * Send one protocol command and decode its result.
   * @param method - Protocol method such as `Page.navigate`.
   * @param params - Method parameters.
   * @param result - Schema of the reply's `result`.
   * @param sessionId - Page session to address, or `undefined` for the browser.
   * @returns The decoded result; fails with `BrowserFailed` on an error reply, a mismatch or a timeout.
   */
  readonly send: <A>(
    method: string,
    params: CdpParams,
    result: Schema.Codec<A>,
    sessionId?: string | undefined,
  ) => Effect.Effect<A, BrowserFailed>
}

/** Requests waiting for their reply, by protocol id. */
type PendingReplies = ReadonlyMap<number, Deferred.Deferred<string>>

/** Mutable state shared by one connection's sender and pump. */
interface CdpState {
  readonly socket: WebSocket
  readonly pending: Ref.Ref<PendingReplies>
  readonly counter: Ref.Ref<number>
}

/** Open the socket; fails with `BrowserFailed` when Chrome refuses it. */
const connect = (url: string) =>
  Effect.callback<WebSocket, BrowserFailed>((resume) => {
    const socket = new WebSocket(url)
    socket.onopen = () => resume(Effect.succeed(socket))
    socket.onerror = () =>
      resume(Effect.fail(new BrowserFailed({ step: 'connect', detail: url })))
  })

/**
 * Route one incoming message to the request it answers; events are ignored.
 * @param pending - Requests waiting for a reply, by id.
 * @param text - The raw JSON text of the message.
 */
const dispatch = (pending: CdpState['pending'], text: string) =>
  Effect.gen(function* () {
    const { id } = yield* Schema.decodeUnknownEffect(ReplyId)(text)
    const waiting =
      id === undefined ? undefined : (yield* Ref.get(pending)).get(id)
    if (waiting) yield* Deferred.succeed(waiting, text)
  })

/**
 * Send a command and return the raw JSON text of its reply.
 * @param state - The connection's socket and bookkeeping.
 * @param method - Protocol method.
 * @param params - Method parameters.
 * @param sessionId - Page session to address, or `undefined` for the browser.
 * @returns The reply text; fails with `BrowserFailed` when no reply arrives within 60 seconds.
 */
const exchange = Effect.fn('Cdp.exchange')(function* (
  state: CdpState,
  method: string,
  params: CdpParams,
  sessionId: string | undefined,
) {
  const id = yield* Ref.updateAndGet(state.counter, (count) => count + 1)
  const reply = yield* Deferred.make<string>()
  yield* Ref.update(state.pending, (all) => new Map(all).set(id, reply))
  state.socket.send(JSON.stringify({ id, method, params, sessionId }))
  return yield* Deferred.await(reply).pipe(
    Effect.timeoutOrElse({
      duration: '60 seconds',
      orElse: () =>
        Effect.fail(
          new BrowserFailed({ step: method, detail: 'no reply in 60 seconds' }),
        ),
    }),
    Effect.ensuring(
      Ref.update(state.pending, (all) => {
        const rest = new Map(all)
        rest.delete(id)
        return rest
      }),
    ),
  )
})

/**
 * Connect to a browser's DevTools endpoint.
 * @param url - The `ws://` URL from Chrome's `DevToolsActivePort` file.
 * @returns The connection; the socket and the pump fiber end with the scope.
 */
export const openCdp = Effect.fn('Cdp.open')(function* (url: string) {
  const socket = yield* Effect.acquireRelease(connect(url), (open) =>
    Effect.sync(() => open.close()),
  )
  const inbox = yield* Queue.unbounded<string>()
  const pending = yield* Ref.make<PendingReplies>(new Map())
  const state: CdpState = { socket, pending, counter: yield* Ref.make(0) }
  socket.onmessage = (event) => Queue.offerUnsafe(inbox, String(event.data))
  yield* Effect.forkScoped(
    Effect.forever(
      Queue.take(inbox).pipe(Effect.flatMap((text) => dispatch(pending, text))),
    ).pipe(Effect.ignore),
  )

  const send: CdpConnection['send'] = (method, params, result, sessionId) =>
    Effect.gen(function* () {
      const fail = (detail: string) =>
        new BrowserFailed({ step: method, detail })
      const text = yield* exchange(state, method, params, sessionId)
      const envelope = yield* Schema.decodeUnknownEffect(replyEnvelope(result))(
        text,
      ).pipe(Effect.mapError((error) => fail(error.message)))
      if (envelope.error) return yield* fail(envelope.error.message)
      if (envelope.result === undefined)
        return yield* fail('reply has no result')
      return envelope.result
    })

  const connection: CdpConnection = { send }
  return connection
})
