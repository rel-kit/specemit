/**
 * Executable schemas for the parts of a documentation folder the preview
 * reads: `meta.json` files and page frontmatter. People edit both by hand, so
 * `preview.docs.ts` skips one that does not decode.
 */
import * as Schema from 'effect/Schema'

/** A `meta.json`: the folder's sidebar label and the order of its entries. */
export const DocsMeta = Schema.Struct({
  title: Schema.optionalKey(Schema.String),
  pages: Schema.optionalKey(Schema.Array(Schema.String)),
})

/** Text of a `meta.json`. */
export const DocsMetaText = Schema.fromJsonString(DocsMeta)

/** Page frontmatter; `_openapi` names the operation a page documents. */
export const DocsFrontmatter = Schema.Struct({
  title: Schema.optionalKey(Schema.String),
  _openapi: Schema.optionalKey(
    Schema.Struct({
      method: Schema.String,
      path: Schema.String,
      operationId: Schema.String,
      tag: Schema.String,
    }),
  ),
})
