/**
 * Types of `mcp-parameter-support.ts`: why a parameter cannot be a tool input.
 */

/** The reason one parameter has no supported wire serialization. */
export type ParameterProblem = {
  /** Stable code: `MCP_PARAMETER_SERIALIZATION_UNSUPPORTED` or `MCP_PARAMETER_SHAPE_UNSUPPORTED`. */
  readonly code: string
  /** Explanation; names no values. */
  readonly message: string
}
