/** Types for `page-session.ts`: how the capture code talks to one browser page. */
import type * as Effect from 'effect/Effect'
import type * as Schema from 'effect/Schema'
import type { BrowserFailed } from './capture.errors'
import type { CdpParams } from './capture.types'

/** A page session: `send` addresses the page rather than the browser. */
export interface PageSession {
  /**
   * Run one DevTools protocol command on the page.
   * @typeParam A - Decoded result.
   * @param method - Command name, such as `Page.navigate`.
   * @param params - Command parameters.
   * @param result - Schema the reply is decoded with.
   * @returns The decoded reply; `BrowserFailed` when the command fails.
   */
  readonly send: <A>(
    method: string,
    params: CdpParams,
    result: Schema.Codec<A>,
  ) => Effect.Effect<A, BrowserFailed>
}
