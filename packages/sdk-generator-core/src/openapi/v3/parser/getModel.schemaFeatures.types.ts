/**
 * Types for `getModel.schemaFeatures.ts`, which reports narrowing JSON Schema
 * keywords that the generated TypeScript types leave out.
 */

/** Where an inspected schema sits in the OpenAPI document. */
export type SchemaFeatureScope = {
  /** JSON Pointer of the schema, without a trailing keyword. */
  readonly pointer: string

  /** Component name when the schema is, or is nested in, a named component schema. */
  readonly schemaName?: string | undefined
}
