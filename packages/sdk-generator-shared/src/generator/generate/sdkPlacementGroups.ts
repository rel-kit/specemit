/**
 * Groups the operations of an SDK into namespaces and their resources, and
 * decides the order in which siblings claim their names. `sdkResourcePaths.ts`
 * hands names out in that order, so the order decides which of two siblings
 * that reduce to one identifier keeps the plain name (issue 65).
 *
 * The order never depends on where a path stands in the document. A sibling
 * whose name already is the identifier it reduces to claims first, so the
 * resource literally called `headers1` stays `headers1` beside `headers-1`
 * and `Headers_1`. The rest follow by their lowest raw path, compared by
 * code unit, and by their name when two share that path (two tags on one
 * path). Reversing the paths of a document therefore changes no name, and
 * the SDK target and the SDK embedded in an MCP server agree. Pure functions.
 */
import { toIdentifier, toSdkFileSegment } from './oopUtils'
import type {
  PendingNamespace,
  PendingResource,
  PendingSibling,
  ResourcePlacement,
} from './sdkResourcePaths.types'

/**
 * Build the key a namespace and resource pair is stored under.
 * @param namespaceName - Namespace name as the operation gives it.
 * @param resourceName - Resource name as the operation gives it.
 * @returns The two file segments joined by a character no segment contains.
 */
export const pairKey = (namespaceName: string, resourceName: string): string =>
  `${toSdkFileSegment(namespaceName, 'api')}/${toSdkFileSegment(resourceName, 'default')}`

/**
 * Pick the lower of two strings.
 * @param known - Lowest value seen so far, if there is one.
 * @param value - Raw path or name of one more operation.
 * @returns The one that sorts first by code unit.
 */
const lower = (known: string | undefined, value: string): string =>
  known === undefined || value < known ? value : known

/**
 * Group placements into namespaces and their resources.
 * @param placements - One entry per operation, in whatever order.
 * @returns Namespaces by file segment, each with its resources and the lowest raw path of its operations.
 */
export const groupPlacements = (
  placements: readonly ResourcePlacement[],
): Map<string, PendingNamespace> => {
  const namespaces = new Map<string, PendingNamespace>()
  for (const placement of placements) {
    const { namespaceName, resourceName, operationName, path } = placement
    const namespaceKey = toSdkFileSegment(namespaceName, 'api')
    const known = namespaces.get(namespaceKey)
    // Names that share a key differ only in spelling; the lowest one stands for the group.
    const name = lower(known?.name, namespaceName)
    const namespace: PendingNamespace = {
      name,
      original: toIdentifier(name, 'api'),
      firstPath: lower(known?.firstPath, path),
      resources: known?.resources ?? new Map<string, PendingResource>(),
    }
    const resourceKey = pairKey(namespaceName, resourceName)
    const seen = namespace.resources.get(resourceKey)
    const resource = lower(seen?.name, resourceName)
    namespace.resources.set(resourceKey, {
      name: resource,
      original: toIdentifier(resource, 'default'),
      firstPath: lower(seen?.firstPath, path),
      operationNames: new Set([...(seen?.operationNames ?? []), operationName]),
    })
    namespaces.set(namespaceKey, namespace)
  }
  return namespaces
}

/**
 * Compare two strings by code unit.
 * @param left - First string.
 * @param right - Second string.
 * @returns A negative number, zero or a positive number, as `Array.prototype.sort` expects; the same on every machine, unlike a locale comparison.
 */
const byCodeUnit = (left: string, right: string): number => {
  if (left === right) return 0
  return left < right ? -1 : 1
}

/**
 * Put siblings in the order they claim names.
 * @typeParam S - Namespace or resource.
 * @param siblings - Keyed siblings of one parent, in whatever order.
 * @returns A new list: siblings whose name is exactly their identifier first, then by lowest raw path, then by name.
 */
export const inClaimOrder = <S extends PendingSibling>(
  siblings: readonly (readonly [string, S])[],
): [string, S][] =>
  siblings
    .map(([key, sibling]): [string, S] => [key, sibling])
    .sort(([, left], [, right]) => {
      const exact =
        Number(right.name === right.original) -
        Number(left.name === left.original)
      if (exact !== 0) return exact
      return (
        byCodeUnit(left.firstPath, right.firstPath) ||
        byCodeUnit(left.name, right.name)
      )
    })
