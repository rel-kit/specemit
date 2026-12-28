/**
 * Types of the validator-emitter spec harness: the shape fixtures under
 * `tests/fixtures/schema-emitter` and what `emitShape` returns for them.
 */
import type {
  JsonObject,
  SchemaDiagnostic,
} from '../../src/generator/generate/schemaEmitter.types'

/** A JSON value a generated validator is asked to accept or reject. */
export type Sample =
  | string
  | number
  | boolean
  | null
  | ReadonlyArray<Sample>
  | { readonly [key: string]: Sample }

/** One JSON Schema construct and the behavior its generated validator must have. */
export type Shape = {
  /** Document the schema's `$ref`s resolve against; absent when it has none. */
  readonly document?: JsonObject
  /** The schema to emit. */
  readonly schema: JsonObject
  /** Values the validator must accept. */
  readonly accepts: ReadonlyArray<Sample>
  /** Values the validator must reject. */
  readonly rejects: ReadonlyArray<Sample>
  /** JSON Pointers of the constraints reported as not enforced, in emission order. */
  readonly warnings: ReadonlyArray<string>
}

/** An emitted schema evaluated with its validator library. */
export type EmittedShape = {
  /** Tells whether a value passes the generated validator. */
  readonly valid: (sample: Sample) => boolean
  /** Findings the emitter recorded while emitting the schema. */
  readonly diagnostics: ReadonlyArray<SchemaDiagnostic>
}
