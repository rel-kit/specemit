/**
 * How search results, link previews and the web manifest describe the site.
 * It restates the hero (`components/landing/hero/hero.tsx`), so change both
 * together, and redraw `opengraph-image.png` when the headline changes.
 */

/** The start of the hero's headline, which every title repeats. */
export const siteHeadline = 'Turn OpenAPI into'

/** Title of the home page and of every link preview. */
export const siteTitle = `${siteHeadline} SDKs, docs & MCP servers | Specemit`

/** One description for search, link previews and the manifest. */
export const siteDescription =
  'Open source command-line tool that turns your OpenAPI spec into a TypeScript SDK, docs, an MCP server, Scalar and Postman. No account, nothing uploaded.'
