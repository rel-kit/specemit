import type path from 'node:path'

/**
 * Inline client source contract used by SDK generation.
 */
export interface InlineClientSource {
  /**
   * Content retained by the SDK generation contract.
   */
  readonly content: string

  /**
   * Path retained by the SDK generation contract.
   */
  readonly path: string
}
