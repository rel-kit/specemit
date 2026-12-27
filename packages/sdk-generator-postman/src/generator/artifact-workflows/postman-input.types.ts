/**
 * Postman request origin contract used by postman conversion.
 */
export type PostmanRequestOrigin = {
  /**
   * Pointer retained by the postman conversion contract.
   */
  readonly pointer: string

  /**
   * Index path retained by the postman conversion contract.
   */
  readonly indexPath: readonly number[]

  /**
   * Name retained by the postman conversion contract.
   */
  readonly name: string
}
