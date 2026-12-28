/**
 * Runtime schemas for the real-world corpus manifest, `corpus.json`. The
 * manifest lists every public specification and Postman collection the
 * validation runs the CLI against, with the per-entry switches the runner
 * honours: extra `mcp` arguments for specifications over the tool cap, the
 * `heavy` marker `--skip-heavy` filters on, `skipVerify` for an SDK whose
 * type-check cannot run on a small machine, `fetch: "url"` for a specification
 * that must be loaded from its address, and an optional live `smoke` call.
 * `corpus.ts` decodes the manifest with `Corpus`; the derived types live in
 * `corpus.types.ts`.
 */
import * as Schema from 'effect/Schema'

/** The corpus section an entry belongs to; `--group` filters on it. */
export const Group = Schema.Literals(['ksa', 'world', 'postman'])

/** A scalar argument value of a smoke call. */
const SmokeValue = Schema.Union([Schema.String, Schema.Number, Schema.Boolean])

/** One live call made through the generated SDK after its steps passed. */
export const SmokeCall = Schema.Struct({
  /** Dotted accessor path from the client to the resource, such as `api.berries`. */
  resource: Schema.NonEmptyString,
  /** The method called on that resource, such as `berryList`. */
  method: Schema.NonEmptyString,
  /** The single input record passed to the method; omitted for a call without input. */
  input: Schema.optionalKey(Schema.Record(Schema.String, SmokeValue)),
  /** Base URL given to the client when the specification's own server is unusable. */
  baseUrl: Schema.optionalKey(Schema.String),
})

/** One specification or collection of the corpus. */
export const CorpusEntry = Schema.Struct({
  /** Unique name; used for the cached input, the output folder and `--only`. */
  name: Schema.String.check(Schema.isPattern(/^[a-z0-9][a-z0-9-]*$/)),
  /** Corpus section. */
  group: Group,
  /** Where the input is downloaded from. */
  url: Schema.String.check(Schema.isPattern(/^https:\/\//)),
  /** `url` hands the address to the CLI instead of a downloaded file (relative external `$ref`s). */
  fetch: Schema.optionalKey(Schema.Literals(['file', 'url'])),
  /** Extra arguments of the `mcp` step, for a specification over the 500-tool cap. */
  mcp: Schema.optionalKey(Schema.Array(Schema.String)),
  /** Leaves `--verify` off the `sdk` step; needs `reason`. */
  skipVerify: Schema.optionalKey(Schema.Boolean),
  /** Why `skipVerify` is set. */
  reason: Schema.optionalKey(Schema.NonEmptyString),
  /** Large input that `--skip-heavy` leaves out. */
  heavy: Schema.optionalKey(Schema.Boolean),
  /** Live call made through the generated SDK. */
  smoke: Schema.optionalKey(SmokeCall),
})

/** The whole manifest file. */
export const Corpus = Schema.Struct({
  entries: Schema.Array(CorpusEntry),
})
