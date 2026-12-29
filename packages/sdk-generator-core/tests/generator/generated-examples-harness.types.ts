/**
 * Types for `generated-examples-harness.ts`: what the example specs read back
 * from one generated resource after the SDK was written to disk and its
 * validators were imported.
 */
import type {
  JsonSample,
  SchemaRegistry,
} from './generated-schemas-harness.types'

/** The `@example` of one generated method. */
export interface MethodExample {
  /** Generated method name, such as `sendMessage`. */
  readonly method: string

  /** Example code as printed in the method comment, without the comment prefix. */
  readonly code: string

  /** The call's input argument evaluated to a value; an empty object when the call has no argument. */
  readonly input: JsonSample
}

/** One generated resource with its validators, examples and README. */
export interface GeneratedExamples {
  /** The resource's validators, keyed by generated method name. */
  readonly schemas: SchemaRegistry

  /** Every `@example` of the resource file, in source order. */
  readonly examples: readonly MethodExample[]

  /** Text of the generated `README.md`. */
  readonly readme: string
}
