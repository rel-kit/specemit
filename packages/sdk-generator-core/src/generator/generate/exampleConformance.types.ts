/**
 * Types of `exampleConformance.ts` and `exampleInput.ts`, which turn the
 * documented or sampled example of an operation into the input object shown in
 * a generated `@example`. Example values are plain JSON, so they reuse the
 * contract's own JSON types from `operationContract.types.ts`.
 */
import type { ContractNode, ContractValue } from './operationContract.types'

/** What the conformance walk needs besides the schema and the value. */
export interface ExampleContext {
  /** The whole source contract, used to follow local `$ref` pointers. */
  readonly document: ContractNode

  /**
   * Samples a fresh value for a schema when the documented one has the wrong
   * JSON type or a required property is missing.
   * @param schema - Resolved schema, without its own `example`.
   * @returns A sampled value, or `undefined` when the sampler has none.
   */
  readonly resample: (schema: ContractNode) => ContractValue | undefined
}

/** Schema nodes one example walk may still visit; the one mutable value of the walk, shared by every branch. */
export interface ExampleBudget {
  /** Nodes left; the walk returns values as they are once this reaches zero. */
  remaining: number
}

/** Where the conformance walk stands inside the schema. */
export interface WalkState {
  /** Schema levels already entered. */
  readonly depth: number

  /** Resolved schemas being conformed between the root and this position. */
  readonly path: ReadonlySet<ContractNode>

  /** Node counter shared by the whole walk. */
  readonly budget: ExampleBudget
}

/** Example values of one operation, keyed by the parsed parameter's `name`. */
export type ExampleValues = Readonly<Record<string, ContractValue>>

/** Input object of an example call, keyed as the generated method's validator expects. */
export type ExampleInput = Record<string, ContractValue>
