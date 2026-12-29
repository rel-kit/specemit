/**
 * Types for `generated-schemas-harness.ts`: the shape of a generated
 * `*.schemas.ts` module as the schema validity specs read it after importing
 * it at run time, and the JSON values those specs feed to its validators.
 */
import type * as z from 'zod/v4'

/** A JSON value a generated validator is asked to accept or reject. */
export type JsonSample =
  | string
  | number
  | boolean
  | null
  | ReadonlyArray<JsonSample>
  | { readonly [key: string]: JsonSample }

/** The two validators generated for one operation. */
export interface OperationValidators {
  /** Validates the method's input object: `body` plus named parameters. */
  readonly input: z.ZodType
  /** Validates the success response body. */
  readonly output: z.ZodType
}

/** A resource's exported registry, keyed by generated method name. */
export type SchemaRegistry = Readonly<Record<string, OperationValidators>>

/** A generated `*.schemas.ts` module, keyed by export name. */
export type GeneratedSchemasModule = Readonly<Record<string, SchemaRegistry>>

/** What a spec gets back for one generated resource. */
export interface GeneratedResource {
  /** The resource's validators, keyed by generated method name. */
  readonly schemas: SchemaRegistry
  /** Text of the generated `*.schemas.ts` file. */
  readonly schemasSource: string
  /** Text of the generated `*.types.ts` file next to it. */
  readonly typesSource: string
}
