/**
 * Option schema of the `sdk` target in the CLI's own vocabulary. One definition
 * serves three readers: `specemit.config.ts` validation (the `sdk` block),
 * `--help` value lists (the `sdk` command reuses the literal sets) and the
 * manifest, which records the effective options under these names. The target
 * maps them to the SDK generator's option names in `sdk.target.ts`, the only
 * place that knows both vocabularies.
 */
import * as Schema from 'effect/Schema'

/** HTTP client the generated SDK uses. */
export const SdkClient = Schema.Literals([
  'angular',
  'axios',
  'fetch',
  'node',
  'xhr',
])

/** Source language the SDK is emitted in. */
export const SdkLanguage = Schema.Literals(['typescript', 'javascript'])

/** Formatter run over the generated files; `none` keeps the generator's own output. */
export const SdkFormat = Schema.Literals(['prettier', 'biome', 'none'])

/** The `sdk` block of the configuration file; every key is optional. */
export const SdkOptionsBlock = Schema.Struct({
  /** HTTP client; defaults to `fetch`. */
  client: Schema.optionalKey(SdkClient),
  /** Output language; defaults to `typescript`. */
  language: Schema.optionalKey(SdkLanguage),
  /** `name` in the SDK's `package.json`; defaults to a name derived from the API title. */
  packageName: Schema.optionalKey(Schema.String),
  /** Include generated tests; defaults to `false`. */
  tests: Schema.optionalKey(Schema.Boolean),
  /** Formatter; defaults to `none`. */
  format: Schema.optionalKey(SdkFormat),
})
