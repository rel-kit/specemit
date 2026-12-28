/**
 * The `docs` block of `specemit.config.ts`: the options of the documentation
 * target. `resolveDocsOptions` fills the default (the API title).
 */
import * as Schema from 'effect/Schema'

/** Options of the `docs` target. */
export const DocsOptionsBlock = Schema.Struct({
  /** Title of the overview; defaults to the API title. */
  title: Schema.optionalKey(Schema.String),
})
