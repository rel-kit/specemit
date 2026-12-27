import type {
  DocumentationNodeField,
  DocumentationOperationIdentityInput,
  DocumentationOperationIdentity,
  DocumentationNodeIdInput,
} from './ids.types'
export type {
  DocumentationNodeField,
  DocumentationOperationIdentityInput,
  DocumentationOperationIdentity,
  DocumentationNodeIdInput,
} from './ids.types'
import type { DocNodeId } from './documentation.types'
import { slugifyDocsSegment } from './markdown'

/**
 * Normalized part for sdk documentation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const normalizedPart = (value: string): string => value.trim()

/**
 * Normalize documentation path according to the sdk documentation contract.
 * @param path - Logical path resolved under this operation’s existing path rules.
 * @returns The `string` result.
 */
export const normalizeDocumentationPath = (path: string): string => {
  const trimmedPath = path.trim().replace(/\/{2,}/g, '/')
  if (!trimmedPath) {
    return '/'
  }

  return trimmedPath.startsWith('/') ? trimmedPath : `/${trimmedPath}`
}

/**
 * Build method path operation key while retaining the sdk documentation conventions.
 * @param method - HTTP method whose casing and request semantics are retained.
 * @param path - Logical path resolved under this operation’s existing path rules.
 * @returns The `string | undefined` result.
 */
export const createMethodPathOperationKey = (
  method: string,
  path: string,
): string | undefined => {
  const normalizedMethod = method.trim().toUpperCase()
  if (!normalizedMethod) {
    return undefined
  }

  return `${normalizedMethod} ${normalizeDocumentationPath(path)}`
}

/**
 * Count values for sdk documentation.
 * @param values - Input values from which the helper constructs its result.
 * @returns The `Map<string, number>` result.
 */
const countValues = (values: readonly string[]): Map<string, number> => {
  const counts = new Map<string, number>()
  values.forEach((value) => {
    counts.set(value, (counts.get(value) ?? 0) + 1)
  })
  return counts
}

/**
 * Resolve documentation operation identities according to the sdk documentation contract.
 * @param operations - Selected operations in their existing declaration order.
 * @returns The `DocumentationOperationIdentity[]` result.
 */
export const resolveDocumentationOperationIdentities = (
  operations: readonly DocumentationOperationIdentityInput[],
): DocumentationOperationIdentity[] => {
  /**
   * Operation ids for sdk documentation.
   */
  const operationIds = operations.map((operation) =>
    normalizedPart(operation.operationId ?? ''),
  )

  /**
   * Operation id counts for sdk documentation.
   */
  const operationIdCounts = countValues(
    operationIds.filter((operationId) => operationId.length > 0),
  )

  /**
   * Method paths for sdk documentation.
   */
  const methodPaths = operations.map((operation) =>
    createMethodPathOperationKey(operation.method, operation.path),
  )

  /**
   * Method path counts for sdk documentation.
   */
  const methodPathCounts = countValues(
    methodPaths.filter((methodPath): methodPath is string =>
      Boolean(methodPath),
    ),
  )

  return operations.map((operation, index) => {
    const operationId = operationIds[index]
    const methodPath = methodPaths[index]

    if (operationId && operationIdCounts.get(operationId) === 1) {
      return {
        key: operationId,
        methodPath,
        operationId,
        source: 'operation-id',
      }
    }

    if (methodPath && methodPathCounts.get(methodPath) === 1) {
      return {
        key: methodPath,
        methodPath,
        operationId: operationId || undefined,
        source: 'method-path',
      }
    }

    return {
      key: undefined,
      methodPath,
      operationId: operationId || undefined,
      source: 'ambiguous',
    }
  })
}

/**
 * To doc node id for sdk documentation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `DocNodeId | undefined` result.
 */
const toDocNodeId = (value: string | undefined): DocNodeId | undefined =>
  value ? (value as DocNodeId) : undefined

/**
 * Operation page prefix for sdk documentation.
 * @param operationKey - Stable method/path or operation identifier used for lookup.
 * @returns The `string | undefined` result.
 */
const operationPagePrefix = (operationKey: string): string | undefined => {
  const normalizedKey = normalizedPart(operationKey)
  return normalizedKey ? `page:operation:${normalizedKey}` : undefined
}

/**
 * Build documentation node id while retaining the sdk documentation conventions.
 * @param input - Input accepted by this domain boundary; normalization and validation follow the declared contract.
 * @returns The `DocNodeId | undefined` result.
 */
export const createDocumentationNodeId = (
  input: DocumentationNodeIdInput,
): DocNodeId | undefined => {
  switch (input.kind) {
    case 'overview':
      return toDocNodeId(`page:overview/${input.field}`)
    case 'tag':
      return toDocNodeId(
        `page:tag:${slugifyDocsSegment(input.tag)}/${input.field}`,
      )
    case 'operation': {
      const pagePrefix = operationPagePrefix(input.operationKey)
      return toDocNodeId(pagePrefix && `${pagePrefix}/${input.field}`)
    }
  }
}
