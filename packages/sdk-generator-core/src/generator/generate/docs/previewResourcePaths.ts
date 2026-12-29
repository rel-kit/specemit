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
 * tag, the same rule the parser applies. With `grouping: 'tag'` an operation
 * that has a first tag is placed under the group `tagGroupName` gives that
 * tag's service name, as the parser does. Pure functions.
 */
import { isRedundantResourceName } from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import {
  defaultSdkGrouping,
  tagGroupName,
  type SdkGrouping,
} from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping'
import {
  allocateSdkResourcePaths,
  sdkMethodCallPath,
  unallocatedSdkResourcePath,
} from '@specemit/sdk-generator-shared/generator/generate/sdkResourcePaths'
import type { RawOperationEntry } from './preview.types'

/**
 * Name the tag group of a raw operation.
 * @param entry - Raw operation; its own first tag decides, not the display tag derived from the path.
 * @param grouping - The generator's `grouping` option.
 * @returns The group in `tag` mode for an operation whose first tag gives a name; `undefined` in `path` mode and for an operation without a usable tag.
 */
const groupNameOf = (
  entry: RawOperationEntry,
  grouping: SdkGrouping,
): string | undefined => {
  if (grouping !== 'tag') return undefined
  return tagGroupName(entry.operation.tags?.[0])
}

/**
 * Name the namespace and the resource of a raw operation.
 * @param entry - Raw operation with its path and tag, and its tag group when it has one.
 * @returns The tag group for both names when the entry carries one. Otherwise the namespace name and the resource name: the tag, or the namespace itself when the tag only repeats it.
 */
const placementOf = (
  entry: RawOperationEntry,
): { namespaceName: string; resourceName: string } => {
  if (entry.sdkGroupName !== undefined)
    return {
      namespaceName: entry.sdkGroupName,
      resourceName: entry.sdkGroupName,
    }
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
 * @param grouping - The generator's `grouping` option; `path` when omitted.
 * @returns The entries, each with its `sdkResourcePath` and, in `tag` mode, the `sdkGroupName` of a tagged operation.
 */
export const withSdkResourcePaths = (
  entries: readonly RawOperationEntry[],
  grouping: SdkGrouping = defaultSdkGrouping,
): RawOperationEntry[] => {
  const grouped = entries.map((entry) => {
    const sdkGroupName = groupNameOf(entry, grouping)
    return sdkGroupName === undefined ? entry : { ...entry, sdkGroupName }
  })
  const placements = grouped.map((entry) => ({
    ...placementOf(entry),
    operationName: entry.operationId,
    path: entry.path,
  }))
  const lookup = allocateSdkResourcePaths(placements)
  return grouped.map((entry, index) => {
    // Invariant: `placements` was mapped from `grouped`, index for index.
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
