/**
 * Result shape of `convertJsonSchema`: the TypeScript declaration and the Zod
 * module produced for one JSON Schema. The docs app's `/format-schema` route
 * returns it as its JSON body, and the CLI `schema` command writes either part.
 */

/** Source text generated for one JSON Schema, both declaring the name `Schema`. */
export interface JsonSchemaConversion {
  /** TypeScript declarations from `json-schema-to-typescript`, without a banner comment. */
  readonly ts: string

  /** An ES module exporting the Zod schema `Schema`, from `json-schema-to-zod`. */
  readonly zod: string
}

/** Which converter failed. */
export type JsonSchemaConversionTarget = 'zod' | 'typescript'
