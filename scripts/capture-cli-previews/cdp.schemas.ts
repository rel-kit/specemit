/**
 * Schemas for the DevTools protocol replies the capture program reads. A reply
 * is decoded in two steps: `ReplyId` finds which request it answers (events
 * have no id and are ignored), then `replyEnvelope(result)` decodes the whole
 * message with the schema of that command's result. Only the fields used are
 * declared; Chrome's other fields are ignored.
 */
import * as Schema from 'effect/Schema'

/** The id of a protocol message; absent on events. */
export const ReplyId = Schema.fromJsonString(
  Schema.Struct({ id: Schema.optionalKey(Schema.Number) }),
)

/**
 * The envelope of one command reply.
 * @param result - Schema of the command's `result` object, which decodes to `A`.
 * @returns A schema for the JSON text of the reply.
 */
export const replyEnvelope = <A>(result: Schema.Codec<A>) =>
  Schema.fromJsonString(
    Schema.Struct({
      id: Schema.Number,
      result: Schema.optionalKey(result),
      error: Schema.optionalKey(Schema.Struct({ message: Schema.String })),
    }),
  )

/** Result of a command whose output is not used. */
export const NoResult = Schema.Struct({})

/** `Target.createBrowserContext`. */
export const BrowserContextResult = Schema.Struct({
  browserContextId: Schema.String,
})

/** `Target.createTarget`. */
export const TargetResult = Schema.Struct({ targetId: Schema.String })

/** `Target.attachToTarget`. */
export const SessionResult = Schema.Struct({ sessionId: Schema.String })

/** `Page.captureScreenshot`: the PNG as base64. */
export const ScreenshotResult = Schema.Struct({ data: Schema.String })

/** `Runtime.evaluate` of an expression that returns a string. */
export const StringEvaluation = Schema.Struct({
  result: Schema.Struct({ value: Schema.optionalKey(Schema.String) }),
  exceptionDetails: Schema.optionalKey(Schema.Struct({ text: Schema.String })),
})
