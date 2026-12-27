import type * as Duration from 'effect/Duration'

/**
 * Generator policies shape contract used by SDK generation.
 */
export interface GeneratorPoliciesShape {
  /**
   * Maximum input-resolution duration before the typed input-timeout failure.
   */
  readonly inputTimeout: Duration.Input

  /**
   * Deadline for one formatter or linter process; cleanup precedes failure propagation.
   */
  readonly outputProcessorTimeout: Duration.Input

  /**
   * Positive maximum of active SDK generations shared across callers of this Layer.
   */
  readonly runConcurrency: number
}
