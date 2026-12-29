/**
 * The names of an operation's namespace and resource, in two steps.
 * `placedNamespaceName` and `placedResourceName` place an operation from the
 * operation alone (its tag group, tag and static path segments). The
 * allocation in `sdkResourcePaths.ts` starts from those names; it may rename
 * a namespace or a resource whose class, folder or schema registry a sibling
 * already produces (issue 65) and stamps the choice on the operation.
 * `getOperationNamespaceName` and `getOperationResourceName` read that choice
 * and fall back to the placed name, so every emitter that derives a class or
 * file name gets the same answer. `oopUtils.ts` re-exports all four under
 * the names its callers import. Pure functions.
 */
import type { Operation } from '../../openapi/common/interfaces/client'
import { isRedundantResourceName } from './oopUtils'
import { untaggedServiceName } from './sdkGrouping.constants'

/**
 * List the static segments of a path.
 * @param operationPath - Path template of an operation, such as `/items/{id}/parts`.
 * @returns The segments that are not parameters, in order: `items`, `parts`.
 */
const staticPathSegments = (operationPath: string): string[] =>
  operationPath
    .split('/')
    .filter(Boolean)
    .filter((segment) => !segment.startsWith('{') && !segment.endsWith('}'))

/**
 * Name the namespace of an operation from the operation alone.
 * @param operation - Operation to place; `sdkGroupName` is set only when the SDK groups by tag.
 * @returns The stamped tag group when there is one, otherwise the first static path segment, or `api` for a path without one. The allocation in `sdkResourcePaths.ts` starts from this name.
 */
export const placedNamespaceName = (operation: Operation): string =>
  operation.sdkGroupName ?? staticPathSegments(operation.path)[0] ?? 'api'

/**
 * Name the resource of an operation from the operation alone.
 * @param operation - Operation to place; `sdkGroupName` is set only when the SDK groups by tag.
 * @returns The stamped tag group when there is one, which makes the resource the namespace's direct resource (`sdk.chat.method`). Otherwise the tag, or the namespace itself when the tag only repeats it, or for an untagged operation the second static path segment.
 */
export const placedResourceName = (operation: Operation): string => {
  if (operation.sdkGroupName !== undefined) return operation.sdkGroupName
  const namespaceName = placedNamespaceName(operation)

  if (operation.service && operation.service !== untaggedServiceName) {
    return isRedundantResourceName(namespaceName, operation.service)
      ? namespaceName
      : operation.service
  }

  return staticPathSegments(operation.path)[1] ?? namespaceName
}

/**
 * Name the namespace of an operation.
 * @param operation - Operation, stamped with its `sdkResourcePath` once the parser has allocated names.
 * @returns The name the namespace's class and folder are derived from: the name the allocation chose when the namespace had to be renamed apart from a sibling, otherwise `placedNamespaceName`.
 */
export const getOperationNamespaceName = (operation: Operation): string =>
  operation.sdkResourcePath?.namespaceName ?? placedNamespaceName(operation)

/**
 * Name the resource of an operation inside its namespace.
 * @param operation - Operation, stamped with its `sdkResourcePath` once the parser has allocated names.
 * @returns The name the resource's class, schema registry and files are derived from: the name the allocation chose when the resource had to be renamed apart from a sibling, otherwise `placedResourceName`.
 */
export const getOperationResourceName = (operation: Operation): string =>
  operation.sdkResourcePath?.resourceName ?? placedResourceName(operation)
