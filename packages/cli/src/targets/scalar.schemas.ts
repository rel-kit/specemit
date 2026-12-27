/**
 * Option schema of the `scalar` target in the CLI's vocabulary: the `scalar`
 * block of the configuration file and the options recorded in the manifest.
 */
import * as Schema from 'effect/Schema'

/** The `scalar` block of the configuration file. */
export const ScalarOptionsBlock = Schema.Struct({
  /** Keep the Bun `server.ts` that serves the viewer; `false` is `--no-server`. Defaults to `true`. */
  server: Schema.optionalKey(Schema.Boolean),
})
