/**
 * Call paths of the docs preview when it is rendered from the OpenAPI
 * document alone. The preview normally takes a method's call path from the
 * generated docs artifacts; without them it derives the path from each raw
 * operation, and must spell it the way the SDK does.
 *
 * `withSdkResourcePaths` runs the shared allocator
 * (`allocateSdkResourcePaths`) over all raw operations, so a nested resource
 * that collides with a member of its namespace class gets the same suffix the
 * SDK emitter gives it, and `entrySdkMethodPath` prints the path of one
 * entry. A raw operation is placed by its first static path segment and its
 * tag, the same rule the parser applies. Pure functions.
 */
import { isRedundantResourceName } from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import {
  allocateSdkResourcePaths,
  sdkMethodCallPath,
  unallocatedSdkResourcePath,
} from '@specemit/sdk-generator-shared/generator/generate/sdkResourcePaths'
import type { RawOperationEntry } from './preview.types'

/**
 * Name the namespace and the resource of a raw operation.
 * @param entry - Raw operation with its path and tag.
 * @returns The namespace name and the resource name: the tag, or the namespace itself when the tag only repeats it.
 */
const placementOf = (
  entry: RawOperationEntry,
): { namespaceName: string; resourceName: string } => {
  const namespaceName =
    entry.path
      .split('/')
      .filter(Boolean)
      .find((segment) => !segment.startsWith('{') && !segment.endsWith('}')) ??
    'api'
  const redundant = isRedundantResourceName(namespaceName, entry.tag)
  return { namespaceName, resourceName: redundant ? namespaceName : entry.tag }
}

/**
 * Choose the resource path of every raw operation.
 * @param entries - All operations of the document, in document order.
 * @returns The entries, each with its `sdkResourcePath`.
 */
export const withSdkResourcePaths = (
  entries: readonly RawOperationEntry[],
): RawOperationEntry[] => {
  const placements = entries.map((entry) => ({
    ...placementOf(entry),
    operationName: entry.operationId,
  }))
  const lookup = allocateSdkResourcePaths(placements)
  return entries.map((entry, index) => {
    // Invariant: `placements` was mapped from `entries`, index for index.
    const { namespaceName, resourceName } = placements[index]!
    return { ...entry, sdkResourcePath: lookup(namespaceName, resourceName) }
  })
}

/**
 * Print the call path of a raw operation.
 * @param entry - Raw operation, with or without a chosen resource path.
 * @returns `sdk.<namespace>[.<resource>].<operationId>`; an entry without a chosen path uses the plain identifiers.
 */
export const entrySdkMethodPath = (entry: RawOperationEntry): string => {
  const { namespaceName, resourceName } = placementOf(entry)
  return sdkMethodCallPath(
    entry.sdkResourcePath ??
      unallocatedSdkResourcePath(namespaceName, resourceName),
    entry.operationId,
  )
}
