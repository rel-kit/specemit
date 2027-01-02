/** Types for the MCP check in `mcp.check.ts`. */

/** How to start one MCP package. */
export type McpRun = {
  /** Absolute package folder. */
  readonly folder: string
  /** Absolute path of the package manager. */
  readonly command: string
  /** Added to the inherited environment. */
  readonly env: Readonly<Record<string, string>>
  /** Address of the API its tools call. */
  readonly apiUrl: string
}
