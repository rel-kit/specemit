/**
 * Types of `exampleBranches.ts`, which chooses the `oneOf` or `anyOf` member
 * an example value is repaired against during the conformance walk.
 */
import type { ContractValue } from './operationContract.types'

/** The union member chosen for one example value. */
export interface UnionBranch {
  /** The chosen member as written, possibly a `$ref`; `undefined` only for a malformed member list. */
  readonly member: ContractValue | undefined

  /** The other members the walk looked at, in declared order. */
  readonly others: readonly ContractValue[]

  /** True for `oneOf`, where the value may match the chosen member only. */
  readonly isExclusive: boolean

  /** True when a discriminator named the member or the value already fitted it; false when it is only the first member of the value's type or the first member. */
  readonly isClear: boolean

  /** The union's discriminator property, when it declares one; that property is never removed from the value. */
  readonly tagProperty: string | undefined
}
