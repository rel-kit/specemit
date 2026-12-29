/**
 * Accounts for the operations an MCP server leaves out because the contract
 * marks them `deprecated`. Selection (`selectMcpOperations` in the shared
 * package) drops them unless `includeDeprecated` is set, and until now nothing
 * said so: a 20-operation contract produced 19 tools with `skipped: 0`.
 * `generateMcpProgram` in `mcp.ts` calls `deprecatedSkips` beside the
 * selection, returns their count as `deprecatedSkipped` and their labels as
 * `deprecatedOperations`, and adds the one diagnostic built here. The CLI
 * words its own copy with `deprecatedSkipMessage`, because it names a flag
 * where the generator names an option. Pure and synchronous.
 */
import { selectMcpOperations } from '@specemit/sdk-generator-shared/generator/artifact-workflows/selection'
import type { McpSelection } from '@specemit/sdk-generator-shared/generator/artifact-workflows/selection'
import type {
  ArtifactDiagnostic,
  ContractOperation,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/** Code of the diagnostic that counts the deprecated operations left out. */
export const deprecatedSkippedCode = 'MCP_DEPRECATED_OPERATIONS_SKIPPED'

/** Operations named in the diagnostic before the rest is counted. */
const listedOperations = 3

/**
 * List the operations left out only because they are deprecated.
 * @param operations - Every operation of the canonical contract.
 * @param options - Selection filters of this run.
 * @returns The deprecated operations every other filter selects, in contract order; empty when `includeDeprecated` is set.
 */
export const deprecatedSkips = (
  operations: ReadonlyArray<ContractOperation>,
  options: McpSelection,
): ReadonlyArray<ContractOperation> =>
  options.includeDeprecated
    ? []
    : selectMcpOperations(operations, {
        ...options,
        includeDeprecated: true,
      }).selected.filter((operation) => operation.operation.deprecated === true)

/**
 * Label the operations for a message.
 * @param skipped - Result of `deprecatedSkips`.
 * @returns `METHOD /path` for each, in contract order.
 */
export const deprecatedSkipLabels = (
  skipped: ReadonlyArray<ContractOperation>,
): ReadonlyArray<string> =>
  skipped.map(
    (operation) => `${operation.method.toUpperCase()} ${operation.path}`,
  )

/**
 * Word the sentence that counts the deprecated operations left out.
 * @param labels - Result of `deprecatedSkipLabels`; not empty.
 * @param remedy - Sentence that says how to include them, in the caller's own terms: the generator names its option, the CLI its flag.
 * @returns The count, the first few operations and the remedy.
 */
export const deprecatedSkipMessage = (
  labels: ReadonlyArray<string>,
  remedy: string,
): string => {
  const listed = labels.slice(0, listedOperations)
  const hidden = labels.length - listed.length
  const examples = `${listed.join(', ')}${hidden > 0 ? ` and ${hidden} more` : ''}`
  return `${labels.length} deprecated ${labels.length === 1 ? 'operation was' : 'operations were'} left out of the tools (${examples}). ${remedy}`
}

/**
 * Build the diagnostic that counts the deprecated operations left out.
 * @param skipped - Result of `deprecatedSkips`.
 * @returns One `info` diagnostic with the count, the first operations and the option that includes them; none when nothing was left out.
 */
export const deprecatedSkipDiagnostics = (
  skipped: ReadonlyArray<ContractOperation>,
): ReadonlyArray<ArtifactDiagnostic> => {
  const [first] = skipped
  if (first === undefined) return []
  return [
    {
      code: deprecatedSkippedCode,
      severity: 'info',
      phase: 'selection',
      pointer: first.pointer,
      message: deprecatedSkipMessage(
        deprecatedSkipLabels(skipped),
        'Set includeDeprecated to generate tools for them.',
      ),
    },
  ]
}
