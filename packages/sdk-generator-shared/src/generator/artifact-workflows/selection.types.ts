/**
 * Mcp selection contract used by portable generator contracts.
 */
export type McpSelection = {
  /**
   * Tags retained by the portable generator contract.
   */
  readonly tags?: readonly string[] | undefined

  /**
   * Operation ids retained by the portable generator contract.
   */
  readonly operationIds?: readonly string[] | undefined

  /**
   * Methods retained by the portable generator contract.
   */
  readonly methods?: readonly string[] | undefined

  /**
   * Exclude tags retained by the portable generator contract.
   */
  readonly excludeTags?: readonly string[] | undefined

  /**
   * Exclude operation ids retained by the portable generator contract.
   */
  readonly excludeOperationIds?: readonly string[] | undefined

  /**
   * Include deprecated retained by the portable generator contract.
   */
  readonly includeDeprecated?: boolean

  /**
   * Include internal retained by the portable generator contract.
   */
  readonly includeInternal?: boolean

  /**
   * Read only retained by the portable generator contract.
   */
  readonly readOnly?: boolean

  /**
   * Acknowledge large selection retained by the portable generator contract.
   */
  readonly acknowledgeLargeSelection?: boolean
}
