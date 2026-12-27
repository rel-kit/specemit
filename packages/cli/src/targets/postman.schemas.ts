/**
 * Option schemas of the `postman` target and `postman sync` in the CLI's
 * vocabulary. Conversion options are shared by both commands; `postman.sync`
 * adds the two sync switches. The target maps them to the Postman generator's
 * option names in `postman.target.ts`.
 */
import * as Schema from 'effect/Schema'

/** How requests are grouped into folders. */
export const PostmanFolders = Schema.Literals(['tags', 'paths'])

/** What requests are named after. */
export const PostmanRequestNames = Schema.Literals(['fallback', 'url'])

/** Where parameter and response example values come from. */
export const PostmanExamples = Schema.Literals(['example', 'schema'])

/** The `postman` block of the configuration file; every key is optional. */
export const PostmanOptionsBlock = Schema.Struct({
  /** Folder grouping; defaults to `tags`. */
  folders: Schema.optionalKey(PostmanFolders),
  /** Request naming; defaults to `fallback`. */
  requestNames: Schema.optionalKey(PostmanRequestNames),
  /** Example source; defaults to `example`. */
  examples: Schema.optionalKey(PostmanExamples),
  /** Include authentication info in examples; defaults to `false`. */
  includeAuth: Schema.optionalKey(Schema.Boolean),
  /** `postman sync`: collection file to update when `--collection` is not passed. */
  collection: Schema.optionalKey(Schema.String),
  /** `postman sync`: refresh example responses; defaults to `false`. */
  syncExamples: Schema.optionalKey(Schema.Boolean),
  /** `postman sync`: delete requests the specification no longer has; defaults to `false`. */
  deleteOrphans: Schema.optionalKey(Schema.Boolean),
})
