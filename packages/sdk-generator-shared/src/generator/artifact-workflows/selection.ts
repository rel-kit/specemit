import type { McpSelection } from './selection.types'
export type { McpSelection } from './selection.types'
import {
  artifactLimits,
  type CanonicalOpenApi,
  type ContractOperation,
  type ArtifactDiagnostic,
} from './types'

/**
 * Select mcp operations for portable generator contracts.
 * @typeParam T - Value or model type carried through the input and result.
 * @param operations - Selected operations in their existing declaration order.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `{ selected: T[]; excluded: T[]; diagnostics: ArtifactDiagnostic[]; backgroundRequired: boolean; }` result.
 */
export const selectMcpOperations = <
  T extends Pick<
    ContractOperation,
    | 'operationId'
    | 'originalOperationId'
    | 'key'
    | 'method'
    | 'tags'
    | 'operation'
  >,
>(
  operations: readonly T[],
  options: McpSelection = {},
) => {
  const tags = new Set(options.tags)
  const ids = new Set(options.operationIds)
  const methods = new Set(
    options.methods?.map((method) => method.toUpperCase()),
  )
  const excludedTags = new Set(options.excludeTags)
  const excludedIds = new Set(options.excludeOperationIds)

  /**
   * Selected for portable generator contracts.
   */
  const selected = operations.filter((operation) => {
    /**
     * Identities for portable generator contracts.
     */
    const identities = [
      operation.operationId,
      operation.key,
      operation.originalOperationId,
    ].filter((id): id is string => !!id)
    return (
      (!tags.size || operation.tags.some((tag) => tags.has(tag))) &&
      (!ids.size || identities.some((id) => ids.has(id))) &&
      (!methods.size || methods.has(operation.method)) &&
      !operation.tags.some((tag) => excludedTags.has(tag)) &&
      !identities.some((id) => excludedIds.has(id)) &&
      (options.includeDeprecated || operation.operation.deprecated !== true) &&
      (options.includeInternal ||
        (operation.operation['x-internal'] !== true &&
          operation.operation['x-private'] !== true)) &&
      (!options.readOnly ||
        ['GET', 'HEAD', 'OPTIONS'].includes(operation.method))
    )
  })
  const selectedSet = new Set(selected)
  const diagnostics: ArtifactDiagnostic[] = []

  /**
   * Error for portable generator contracts.
   * @param code - Code supplied to this operation under its declared contract.
   * @param message - Human-readable diagnostic text; telemetry omits sensitive payloads.
   * @returns The `number` result.
   */
  const error = (code: string, message: string) =>
    diagnostics.push({ code, message, phase: 'selection', severity: 'error' })
  if (!selected.length)
    error('MCP_EMPTY_SELECTION', 'Select at least one operation.')
  if (selected.length > artifactLimits.tools)
    error(
      'MCP_TOOL_LIMIT',
      `${selected.length} operations are selected, but one MCP server holds at most ${artifactLimits.tools} tools.`,
    )
  if (selected.length > 100 && !options.acknowledgeLargeSelection)
    error(
      'MCP_SELECTION_ACKNOWLEDGEMENT',
      `${selected.length} operations are selected. Acknowledge the large tool count before generating more than 100 tools (at most ${artifactLimits.tools}).`,
    )
  if (selected.length > 50)
    diagnostics.push({
      code: 'MCP_LARGE_SELECTION',
      severity: 'warning',
      phase: 'selection',
      message:
        'More than 50 tools can make tool discovery harder; consider a smaller selection.',
    })
  return {
    selected,
    excluded: operations.filter((operation) => !selectedSet.has(operation)),
    diagnostics,
    backgroundRequired: selected.length > artifactLimits.synchronousTools,
  }
}

/**
 * Specification selection view for portable generator contracts.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @returns The computed result under the existing portable generator contract.
 */
export const specificationSelectionView = (canonical: CanonicalOpenApi) => {
  const tagCounts = new Map<string, number>()
  for (const operation of canonical.operations)
    for (const tag of new Set(operation.tags))
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
  return {
    canonicalSha256: canonical.canonicalSha256,
    sourceFormat: canonical.sourceFormat,
    sourceVersion: canonical.sourceVersion,
    title:
      typeof (canonical.document.info as Record<string, unknown> | undefined)
        ?.title === 'string'
        ? String((canonical.document.info as Record<string, unknown>).title)
        : 'API',
    operationCount: canonical.operations.length,
    schemaCount: canonical.schemaCount,
    diagnostics: canonical.diagnostics,
    operations: canonical.operations.map((operation) => ({
      key: operation.key,
      operationId: operation.operationId,
      method: operation.method,
      path: operation.path,
      tags: operation.tags,
      deprecated: operation.operation.deprecated === true,
      internal:
        operation.operation['x-internal'] === true ||
        operation.operation['x-private'] === true,
    })),
    presets: [...tagCounts.keys()].sort().map((tag) => ({
      name: tag,
      tags: [tag],
      operationCount: tagCounts.get(tag)!,
    })),
  }
}
