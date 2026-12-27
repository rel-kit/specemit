import type * as Tracer from 'effect/Tracer'

/**
 * Captured log contract used by regression verification.
 */
export interface CapturedLog {
  /**
   * Annotations retained by the regression verification contract.
   */
  readonly annotations: Readonly<Record<string, unknown>>

  /**
   * Level retained by the regression verification contract.
   */
  readonly level: string

  /**
   * Message retained by the regression verification contract.
   */
  readonly message: unknown
}

/**
 * Captured span contract used by regression verification.
 */
export interface CapturedSpan extends Tracer.Span {
  /**
   * Attributes retained by the regression verification contract.
   */
  readonly attributes: Map<string, unknown>
}
