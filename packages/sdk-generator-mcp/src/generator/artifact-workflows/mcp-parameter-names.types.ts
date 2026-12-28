/**
 * Types of `mcp-parameter-names.ts`: the record of one parameter that received
 * a different tool-input name because its identifier was shared.
 */

/** One parameter whose input name differs from the identifier of its wire name. */
export type ParameterRename = {
  /** Name sent on the wire, exactly as the contract declares it. */
  readonly wireName: string
  /** OpenAPI location: `path`, `query`, `header` or `cookie`. */
  readonly location: string
  /** Identifier that several parameters of the operation produced. */
  readonly sharedName: string
  /** Property the tool input uses for this parameter. */
  readonly inputName: string
}
