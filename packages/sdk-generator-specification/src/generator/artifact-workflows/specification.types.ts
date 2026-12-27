import type { canonicalizeSpecification } from './specification'

/** Canonicalization contract shared by live and fixture-backed Layers. */
export interface SpecificationServiceShape {
  /**
   * Canonicalize retained by the contract canonicalization contract.
   */
  readonly canonicalize: typeof canonicalizeSpecification
}
