/**
 * Schemas for the one JSON document the CLI prints on stdout under `--json`:
 * `{ ok: true, command, result }` on success and `{ ok: false, error }` on
 * failure, the contract of `packages/cli/src/services/reporter.stream.ts`.
 * Only the members the validation records are described (diagnostics, error
 * tag and message); everything else in the document is ignored, so a new
 * result field in the CLI does not break the validation.
 */
import * as Schema from 'effect/Schema'

/** One specification diagnostic. */
const Diagnostic = Schema.Struct({
  code: Schema.String,
  /** `error` or `warning`. */
  severity: Schema.String,
  message: Schema.String,
  /** JSON pointer into the specification, when the CLI knows the place. */
  pointer: Schema.optionalKey(Schema.NullOr(Schema.String)),
})

/** A run that succeeded. */
const Succeeded = Schema.Struct({
  ok: Schema.Literal(true),
  result: Schema.Struct({
    diagnostics: Schema.optionalKey(Schema.Array(Diagnostic)),
  }),
})

/** A run that failed, with the CLI's failure report. */
const Failed = Schema.Struct({
  ok: Schema.Literal(false),
  error: Schema.Struct({
    tag: Schema.String,
    message: Schema.String,
    diagnostics: Schema.optionalKey(Schema.Array(Diagnostic)),
  }),
})

/** The stdout of a `--json` run, decoded from its JSON text. */
export const CliDocument = Schema.fromJsonString(
  Schema.Union([Succeeded, Failed]),
)
