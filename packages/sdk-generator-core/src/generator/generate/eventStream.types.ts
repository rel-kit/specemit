/**
 * Types of `eventStream.ts`, which handles operations whose success response
 * is a server-sent event stream.
 */

/**
 * How an operation uses `text/event-stream` in its success responses:
 * `none` when it does not, `only` when it is the single success media type,
 * `mixed` when the operation also declares another one, such as JSON.
 */
export type EventStreamKind = 'none' | 'only' | 'mixed'

/** One generated method whose operation declares an event stream. */
export interface EventStreamOperation {
  /** Method name in the generated SDK, such as `createChatCompletion`. */
  readonly name: string

  /** HTTP method in upper case. */
  readonly method: string

  /** Path template of the operation. */
  readonly path: string

  /** Whether the stream is the only success media type or one of several. */
  readonly kind: Exclude<EventStreamKind, 'none'>
}
