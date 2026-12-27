/**
 * Subtitles of the generated-target views (SDK, Scalar, MCP, Postman or
 * OpenAPI). Each names what the view shows once, then the API it was
 * generated from, such as "MCP server generated-api-mcp, generated from
 * Swagger Petstore." A name that itself contains "generated" (the default
 * MCP server name) therefore never reads as "the generated generated-…".
 */

/**
 * The subtitle of a generated-target view.
 * @param what - What the view shows, with its name if it has one, such as `MCP server generated-api-mcp`.
 * @param apiTitle - The API title from the manifest; empty when the specification has none.
 * @returns One sentence for the page's `description`.
 */
export const viewSubtitle = (what: string, apiTitle: string): string =>
  `${what}, generated from ${apiTitle.trim() || 'the specification'}.`
