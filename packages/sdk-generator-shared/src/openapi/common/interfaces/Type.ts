/**
 * Type contract used by portable generator contracts.
 */
export interface Type {
  /**
   * $refs retained by the portable generator contract.
   */
  $refs: string[]

  /**
   * Base retained by the portable generator contract.
   */
  base: string

  /**
   * Imports retained by the portable generator contract.
   */
  imports: string[]

  /**
   * Is nullable retained by the portable generator contract.
   */
  isNullable: boolean

  /**
   * Template retained by the portable generator contract.
   */
  template: string | null

  /**
   * Type retained by the portable generator contract.
   */
  type: string
}
