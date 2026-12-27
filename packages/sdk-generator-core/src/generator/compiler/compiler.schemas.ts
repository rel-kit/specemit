import * as Schema from 'effect/Schema'

/** File identity and header policy accepted at the compiler boundary. */
export const CompilerFileOptions = Schema.Struct({
  /** Retained for compatibility; file assembly performs no filesystem access. */
  dir: Schema.String,
  /** Requested filename before the established `.gen` suffix rule. */
  name: Schema.String,
  /** Include the generator header; omission defaults to true. */
  header: Schema.optional(Schema.Boolean),
})
