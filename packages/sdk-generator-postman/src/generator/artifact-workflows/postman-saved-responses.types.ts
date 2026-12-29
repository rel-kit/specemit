/**
 * Types of `postman-saved-responses.ts`, which replaces the credentials a
 * saved response body returns.
 */

/** One credential replaced inside a saved response body. */
export interface SavedResponseRedaction {
  /** Diagnostic text for the replacement; it names the member, never the value. */
  readonly message: string

  /** JSON Pointer of the response body the credential was found in. */
  readonly pointer: string

  /**
   * The removed literal and its placeholder, present only when the literal
   * is distinctive enough to be replaced wherever else the collection
   * repeats it.
   */
  readonly scrub: readonly [literal: string, placeholder: string] | undefined
}
