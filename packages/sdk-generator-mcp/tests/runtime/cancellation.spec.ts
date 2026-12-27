import { describe, expect, it } from '@effect/vitest'
import * as Cause from 'effect/Cause'
import * as Deferred from 'effect/Deferred'
import * as Effect from 'effect/Effect'
import * as Exit from 'effect/Exit'
import * as Fiber from 'effect/Fiber'
import * as Option from 'effect/Option'
import { TestClock } from 'effect/testing'
import {
  executeMcpOperationEffect,
  mcpRuntimeDefinitionSchema,
  mcpRuntimeOperationSchema,
} from '../../src/generator/artifact-workflows/mcp-runtime'

/** Valid public runtime definition with a controlled one-second deadline. */
const definition = mcpRuntimeDefinitionSchema.parse({
  schemaVersion: 1,
  name: 'cancellation-fixture',
  source: { rawSha256: 'a'.repeat(64), canonicalSha256: 'b'.repeat(64) },
  timeoutMs: 1000,
  fixedBaseUrl: 'https://fixture.invalid',
  authentication: [],
  serverEnvironment: {},
  components: {},
  tools: [],
})

/** GET operation without credentials or body; only response-header acquisition is exercised. */
const operation = mcpRuntimeOperationSchema.parse({
  id: 'waitForHeaders',
  method: 'GET',
  path: '/pending',
  parameters: [],
  servers: [],
  security: [],
})

/**
 * Construct a transport that remains pending until its request signal aborts.
 * @param ready - Publishes the installed signal after the abort listener is registered.
 * @param aborted - Completes when the cancellation-capable transport observes abort.
 * @returns A fetch adapter whose Promise rejects with the supplied signal reason.
 */
const pendingTransport =
  (ready: Deferred.Deferred<AbortSignal>, aborted: Deferred.Deferred<void>) =>
  (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
    new Promise((_resolve, reject) => {
      const signal = init?.signal
      if (!signal) {
        reject(new Error('Runtime did not supply a cancellation signal'))
        return
      }
      signal.addEventListener(
        'abort',
        () => {
          Effect.runSync(Deferred.succeed(aborted, undefined))
          reject(signal.reason)
        },
        { once: true },
      )
      Effect.runSync(Deferred.succeed(ready, signal))
    })

describe('MCP pending response acquisition', () => {
  it.effect(
    'aborts a pending fetch at its injected deadline before headers arrive',
    () =>
      Effect.gen(function* () {
        const ready = yield* Deferred.make<AbortSignal>()
        const aborted = yield* Deferred.make<void>()
        const fiber = yield* executeMcpOperationEffect(
          definition,
          operation,
          {},
          undefined,
          {
            env: {},
            fetch: pendingTransport(ready, aborted),
          },
        ).pipe(Effect.forkScoped)
        const signal = yield* Deferred.await(ready)
        expect(signal.aborted).toBe(false)
        yield* TestClock.adjust('1 second')
        const exit = yield* Fiber.await(fiber)
        yield* Deferred.await(aborted)
        expect(signal.aborted).toBe(true)
        const error = Exit.isFailure(exit)
          ? Cause.findErrorOption(exit.cause)
          : Option.none()
        expect(Option.isSome(error) && error.value._tag).toBe(
          'McpOperationError',
        )
        expect(Option.isSome(error) && error.value.cause).toBeInstanceOf(
          DOMException,
        )
        expect(
          Option.isSome(error) &&
            error.value.cause instanceof DOMException &&
            error.value.cause.name,
        ).toBe('TimeoutError')
      }),
  )

  it.effect(
    'owner interruption aborts the network acquisition and completes cleanup',
    () =>
      Effect.gen(function* () {
        const ready = yield* Deferred.make<AbortSignal>()
        const aborted = yield* Deferred.make<void>()
        const fiber = yield* executeMcpOperationEffect(
          definition,
          operation,
          {},
          undefined,
          {
            env: {},
            fetch: pendingTransport(ready, aborted),
          },
        ).pipe(Effect.forkScoped)
        const signal = yield* Deferred.await(ready)
        yield* Fiber.interrupt(fiber)
        yield* Deferred.await(aborted)
        const exit = yield* Fiber.await(fiber)
        expect(signal.aborted).toBe(true)
        expect(
          Exit.isFailure(exit) && Cause.hasInterruptsOnly(exit.cause),
        ).toBe(true)
      }),
  )
})
