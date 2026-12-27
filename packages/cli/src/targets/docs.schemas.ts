/**
 * The `docs` block of `specemit.config.ts`: the options of the Blume
 * documentation target. Every key is optional; `resolveDocsOptions` fills the
 * defaults (API title, no base path, `blume.config.ts` written).
 */
import * as Schema from 'effect/Schema'

/** A route segment such as `/docs`: starts with `/`, no trailing slash, no spaces. */
const BasePath = Schema.String.check(
  Schema.isPattern(/^\/[A-Za-z0-9._~\-/]*[A-Za-z0-9._~-]$/),
)

/** Options of the `docs` target. */
export const DocsOptionsBlock = Schema.Struct({
  /** Site and overview title; defaults to the API title. */
  title: Schema.optionalKey(Schema.String),
  /** Route segment every page mounts under, written as `basePath` in `blume.config.ts`. */
  basePath: Schema.optionalKey(BasePath),
  /** Write `blume.config.ts`; defaults to `true`. */
  blumeConfig: Schema.optionalKey(Schema.Boolean),
})
