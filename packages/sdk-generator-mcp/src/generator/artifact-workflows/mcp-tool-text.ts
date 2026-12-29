/**
 * The human-readable text of one MCP tool. `mcp.ts` uses it for the runtime
 * definition `mcp serve` exposes and for the `*.tools.ts` metadata of a
 * generated project, so both describe a tool the same way. A model picks
 * tools by their description, and an operation that has only a `summary`
 * used to get `description: ''`; a blank `description` now falls back to the
 * summary and then to a sentence built from the method and path. Pure and
 * synchronous.
 */
import type { ContractOperation } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/**
 * Read a text member of an operation.
 * @param operation - Canonical operation.
 * @param member - `summary` or `description`.
 * @returns The trimmed text, or `undefined` when the member is absent, not a string or blank.
 */
const textOf = (
  operation: ContractOperation,
  member: 'summary' | 'description',
): string | undefined => {
  const value = operation.operation[member]
  const text = typeof value === 'string' ? value.trim() : ''
  return text === '' ? undefined : text
}

/**
 * Describe a tool for the model that chooses it.
 * @param operation - Canonical operation behind the tool.
 * @returns The operation's description, else its summary, else `Calls <METHOD> <path>.`; never blank.
 */
export const toolDescription = (operation: ContractOperation): string =>
  textOf(operation, 'description') ??
  textOf(operation, 'summary') ??
  `Calls ${operation.method.toUpperCase()} ${operation.path}.`

/**
 * Title a tool for people.
 * @param operation - Canonical operation behind the tool.
 * @param name - Tool name, used when the operation has no summary.
 * @returns The operation's summary, or the tool name.
 */
export const toolTitle = (operation: ContractOperation, name: string): string =>
  textOf(operation, 'summary') ?? name
