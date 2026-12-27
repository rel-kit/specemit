/**
 * A page inside an isolated browser context, driven through a `CdpConnection`:
 * `openPage` creates the context (so no storage, cache or theme choice leaks
 * between captures), a blank page in it at the fixed viewport with
 * `prefers-color-scheme` and reduced motion emulated and the stabilising style
 * injected into every document, and `evaluate` runs page JavaScript that
 * returns a string. Closing the caller's scope disposes the context.
 */
import * as Effect from 'effect/Effect'
import * as Schema from 'effect/Schema'
import { BrowserFailed } from './capture.errors'
import type { CdpParams, PreviewTheme } from './capture.types'
import { captureSettings } from './capture.views'
import type { CdpConnection } from './cdp.connection'
import {
  BrowserContextResult,
  NoResult,
  SessionResult,
  StringEvaluation,
  TargetResult,
} from './cdp.schemas'
import { stableStyleSource } from './page-settle'

/** A page session: `send` addresses the page rather than the browser. */
export interface PageSession {
  readonly send: <A>(
    method: string,
    params: CdpParams,
    result: Schema.Codec<A>,
  ) => Effect.Effect<A, BrowserFailed>
}

/**
 * Evaluate an async expression that returns a string.
 * @param page - The page session.
 * @param expression - JavaScript resolving to a string.
 * @returns The string; fails with `BrowserFailed` when the page throws.
 */
export const evaluate = (page: PageSession, expression: string) =>
  Effect.gen(function* () {
    const reply = yield* page.send(
      'Runtime.evaluate',
      { expression, awaitPromise: true, returnByValue: true },
      StringEvaluation,
    )
    if (reply.exceptionDetails)
      return yield* new BrowserFailed({
        step: 'Runtime.evaluate',
        detail: reply.exceptionDetails.text,
      })
    return reply.result.value ?? ''
  })

/** Create an isolated context and attach to a blank page in it. */
const attachPage = Effect.fn('pageSession.attach')(function* (
  connection: CdpConnection,
) {
  const { browserContextId } = yield* Effect.acquireRelease(
    connection.send(
      'Target.createBrowserContext',
      { disposeOnDetach: false },
      BrowserContextResult,
    ),
    ({ browserContextId }) =>
      Effect.ignore(
        connection.send(
          'Target.disposeBrowserContext',
          { browserContextId },
          NoResult,
        ),
      ),
  )
  const { targetId } = yield* connection.send(
    'Target.createTarget',
    { url: 'about:blank', browserContextId },
    TargetResult,
  )
  const { sessionId } = yield* connection.send(
    'Target.attachToTarget',
    { targetId, flatten: true },
    SessionResult,
  )
  const page: PageSession = {
    send: (method, params, result) =>
      connection.send(method, params, result, sessionId),
  }
  return page
})

/**
 * Open a configured page.
 * @param connection - The browser connection.
 * @param theme - Appearance to emulate.
 * @returns The page session; its context is disposed when the scope closes.
 */
export const openPage = Effect.fn('pageSession.open')(function* (
  connection: CdpConnection,
  theme: PreviewTheme,
) {
  const page = yield* attachPage(connection)
  yield* page.send(
    'Emulation.setDeviceMetricsOverride',
    { ...captureSettings, mobile: false },
    NoResult,
  )
  yield* page.send(
    'Emulation.setEmulatedMedia',
    {
      features: [
        { name: 'prefers-color-scheme', value: theme },
        { name: 'prefers-reduced-motion', value: 'reduce' },
      ],
    },
    NoResult,
  )
  yield* page.send(
    'Page.addScriptToEvaluateOnNewDocument',
    { source: stableStyleSource },
    NoResult,
  )
  return page
})
