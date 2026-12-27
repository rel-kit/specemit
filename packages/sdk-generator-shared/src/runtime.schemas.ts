import * as Schema from 'effect/Schema'

/** Decoded worker resource limits, separate from public Zod wire contracts. */
export const WorkerPolicySchema = Schema.Struct({
  phaseTimeoutMs: Schema.Number.check(Schema.isGreaterThan(0)),
  totalTimeoutMs: Schema.Number.check(Schema.isGreaterThan(0)),
  outputBytes: Schema.Number.check(Schema.isGreaterThan(0)),
})

/** Serializable internal resource failure used when crossing executable boundaries. */
export class ResourceFailure extends Schema.TaggedError<ResourceFailure>()(
  'ResourceFailure',
  {
    operation: Schema.String,
    reason: Schema.Literals(['unavailable', 'limit', 'deadline']),
  },
) {}
