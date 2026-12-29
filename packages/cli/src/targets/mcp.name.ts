/**
 * Chooses the name of an MCP project when the user gave none. Every generated
 * server used to be called `generated-api-mcp`, so two servers in one MCP
 * client could not be told apart. `mcp.target.ts` now asks `projectName`
 * for a name built from the contract's `info.title` (`Tabby API Reference`
 * gives `tabby-api-reference-mcp`); `--name` and `mcp.name` still win, and a
 * title that gives no usable slug keeps `generated-api-mcp`. Pure and
 * synchronous.
 */
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { McpTargetOptions } from './mcp.target.types'

/** Name used when the contract's title gives no slug. */
export const defaultMcpName = 'generated-api-mcp'

/** Longest slug kept before the `-mcp` suffix; the generator accepts 70 characters in all. */
const slugLimit = 60

/**
 * Derive a project name from an API title.
 * @param title - `info.title` of the contract; any other value counts as absent.
 * @returns The title in lower case, accents removed, with every run of other characters as one hyphen, followed by `-mcp` unless it already ends in `mcp`; `generated-api-mcp` when the title is absent or its slug does not start with a letter.
 */
export const mcpServerName = (title: string | undefined): string => {
  const slug = (title ?? '')
    .normalize('NFKD')
    // Decomposed accents are dropped, so `é` stays `e` instead of splitting the word.
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, slugLimit)
    .replace(/-+$/, '')
  if (!/^[a-z]/.test(slug)) return defaultMcpName
  return /(^|-)mcp$/.test(slug) ? slug : `${slug}-mcp`
}

/**
 * Choose the project name of one run.
 * @param canonical - Canonical specification; its `info.title` names the project when the user gave no name.
 * @param options - Effective MCP options; only `name` is read.
 * @returns The configured name, else the one derived from the title.
 */
export const projectName = (
  canonical: CanonicalOpenApi,
  options: Pick<McpTargetOptions, 'name'>,
): string => {
  if (options.name !== undefined) return options.name
  const info = canonical.document.info
  const title =
    typeof info === 'object' && info !== null && 'title' in info
      ? info.title
      : undefined
  return mcpServerName(typeof title === 'string' ? title : undefined)
}
