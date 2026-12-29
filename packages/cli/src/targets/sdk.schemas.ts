/**
 * Option schema of the `sdk` target in the CLI's own vocabulary. One definition
 * serves three readers: `specemit.config.ts` validation (the `sdk` block),
 * `--help` value lists (the `sdk` command reuses the literal sets) and the
 * manifest, which records the effective options under these names. The target
 * maps them to the SDK generator's option names in `sdk.target.ts`, the only
 * place that knows both vocabularies.
 */
import * as Schema from 'effect/Schema'
import { sdkGroupingModes } from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping'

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

/** Formatter run over the generated files: `prettier` is specemit's built-in pass with fixed options, `biome` runs the user's installed Biome, `none` keeps the generator's own output. */
export const SdkFormat = Schema.Literals(['prettier', 'biome', 'none'])

/**
 * How SDK methods are grouped on the entry object. `path` uses the first path
 * segment and the tag; `tag` puts a method under its first tag alone
 * (`sdk.chat.chatPostMessage`). The `docs` and `mcp` targets read the same
 * setting, because they print or embed the SDK's call paths. The values are
 * the generator's own `grouping` modes.
 */
export const SdkGroupBy = Schema.Literals(sdkGroupingModes)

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
  /** Formatter; defaults to `prettier`, or `none` when the top-level `format` is `false`. */
  format: Schema.optionalKey(SdkFormat),
  /** Method grouping, also used by `docs` and `mcp`; defaults to `path`. */
  groupBy: Schema.optionalKey(SdkGroupBy),
})
