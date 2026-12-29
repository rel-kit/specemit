/**
 * Types for `postman-body-secrets.ts`, which replaces credentials written
 * into a raw JSON request body.
 */

/** A raw request body after its credentials were replaced. */
export type BodyRedaction = {
  /** Body text with a placeholder in place of each credential. */
  readonly text: string

  /**
   * The replaced members in body order. `value` is the literal that was
   * removed; it is used only to scrub other copies and is never reported.
   */
  readonly removed: readonly {
    /** Member name as the body writes it. */
    readonly name: string

    /** The removed literal, without its quotes. */
    readonly value: string
  }[]
}
