/**
 * Chooses the property names that lead from the SDK entry object to each
 * resource (`sdk.items.headers1`), so that no generated class declares a
 * member twice (issue 58).
 *
 * A name is taken when the class that would hold the property already has a
 * member of that name. For a namespace on the entry class those are the
 * entry class's own members (`client`) and the other namespaces. For a nested
 * resource they are its sibling resources and, only when the namespace has a
 * direct resource whose class it extends, the members of the `Resource` base
 * class and the operations of that direct resource. A namespace without a
 * direct resource extends nothing, so `headers` stays `headers` there.
 *
 * Names are handed out in two passes, in first-seen order: every property
 * whose own name is free keeps it, then each remaining one gets the lowest
 * numeric suffix that is still free. `/items/headers` beside a resource
 * literally called `headers1` therefore becomes `headers2`.
 *
 * `allocateSdkResourcePaths` is the single place this is decided. The parser
 * stamps its answer on every operation (`Operation.sdkResourcePath`), which
 * the SDK emitter, the docs pages, the examples and `getSdkMethodPath` read;
 * the docs preview runs it over the raw operations. Pure functions.
 */
import { toIdentifier, toSdkFileSegment } from './oopUtils'
import {
  resourceBaseMemberNames,
  sdkEntryMemberNames,
} from './resourceBaseMembers'
import type {
  PendingNamespace,
  PendingResource,
  ResourcePlacement,
  SdkResourcePath,
  SdkResourcePathLookup,
} from './sdkResourcePaths.types'

export type {
  ResourcePlacement,
  SdkResourcePath,
  SdkResourcePathLookup,
} from './sdkResourcePaths.types'

/**
 * Build the key a namespace and resource pair is stored under.
 * @param namespaceName - Namespace name as the operation gives it.
 * @param resourceName - Resource name as the operation gives it.
 * @returns The two file segments joined by a character no segment contains.
 */
const pairKey = (namespaceName: string, resourceName: string): string =>
  `${toSdkFileSegment(namespaceName, 'api')}/${toSdkFileSegment(resourceName, 'default')}`

/**
 * Hand out one unique property name per candidate.
 * @param originals - Wanted names, in first-seen order; repeats are allowed.
 * @param taken - Names the holding class already declares.
 * @returns One name per candidate, in the same order: its own name when free, otherwise that name with the lowest free numeric suffix.
 */
export const claimPropertyNames = (
  originals: readonly string[],
  taken: ReadonlySet<string>,
): string[] => {
  const claimed = new Set<string>()
  const isFree = (name: string) => !taken.has(name) && !claimed.has(name)
  const chosen = originals.map((name) => {
    if (!isFree(name)) return undefined
    claimed.add(name)
    return name
  })
  return chosen.map((name, index) => {
    if (name !== undefined) return name
    let suffix = 1
    while (!isFree(`${originals[index]}${suffix}`)) suffix += 1
    claimed.add(`${originals[index]}${suffix}`)
    return `${originals[index]}${suffix}`
  })
}

/**
 * Group placements into namespaces and their resources.
 * @param placements - One entry per operation, in document order.
 * @returns Namespaces by file segment, in first-seen order.
 */
const groupPlacements = (
  placements: readonly ResourcePlacement[],
): Map<string, PendingNamespace> => {
  const namespaces = new Map<string, PendingNamespace>()
  for (const { namespaceName, resourceName, operationName } of placements) {
    const namespaceKey = toSdkFileSegment(namespaceName, 'api')
    const namespace = namespaces.get(namespaceKey) ?? {
      original: toIdentifier(namespaceName, 'api'),
      resources: new Map<string, PendingResource>(),
    }
    const resourceKey = pairKey(namespaceName, resourceName)
    const resource = namespace.resources.get(resourceKey) ?? {
      original: toIdentifier(resourceName, 'default'),
      operationNames: new Set<string>(),
    }
    resource.operationNames.add(operationName)
    namespace.resources.set(resourceKey, resource)
    namespaces.set(namespaceKey, namespace)
  }
  return namespaces
}

/**
 * Choose the paths of one namespace's resources.
 * @param namespace - Namespace with its resources.
 * @param namespaceProperty - Property already chosen for the namespace.
 * @returns The path of each resource, keyed like `namespace.resources`.
 */
const namespacePaths = (
  namespace: PendingNamespace,
  namespaceProperty: string,
): [string, SdkResourcePath][] => {
  const entries = [...namespace.resources.entries()]
  const direct = entries.find(
    ([, resource]) => resource.original === namespace.original,
  )
  const nested = entries.filter((entry) => entry !== direct)
  // The namespace class inherits members only through its direct resource.
  // Its own property name stays reserved: that name marks the direct resource.
  const inherited = direct
    ? [...resourceBaseMemberNames, ...direct[1].operationNames]
    : []
  const taken = new Set([namespaceProperty, ...inherited])
  const names = claimPropertyNames(
    nested.map(([, resource]) => resource.original),
    taken,
  )
  const paths = nested.map(([key], index): [string, SdkResourcePath] => [
    key,
    // Invariant: `claimPropertyNames` returns one name per candidate.
    { namespaceProperty, resourceProperty: names[index]!, isDirect: false },
  ])
  if (direct === undefined) return paths
  const path = {
    namespaceProperty,
    resourceProperty: namespaceProperty,
    isDirect: true,
  }
  return [[direct[0], path], ...paths]
}

/**
 * Choose the property names of every namespace and resource.
 * @param placements - One entry per operation of the SDK, in document order.
 * @returns A lookup from namespace and resource name to the chosen path.
 */
export const allocateSdkResourcePaths = (
  placements: readonly ResourcePlacement[],
): SdkResourcePathLookup => {
  const namespaces = [...groupPlacements(placements).values()]
  const properties = claimPropertyNames(
    namespaces.map((namespace) => namespace.original),
    new Set(sdkEntryMemberNames),
  )
  const paths = new Map(
    namespaces.flatMap((namespace, index) =>
      // Invariant: `claimPropertyNames` returns one name per namespace.
      namespacePaths(namespace, properties[index]!),
    ),
  )
  return (namespaceName, resourceName) =>
    paths.get(pairKey(namespaceName, resourceName))
}

/**
 * Compute the path a resource has when nothing else is known about the SDK.
 * @param namespaceName - Namespace name of the operation.
 * @param resourceName - Resource name of the operation.
 * @returns The path built from the two identifiers alone, with no collision handling. It serves callers that hold an operation the parser never stamped.
 */
export const unallocatedSdkResourcePath = (
  namespaceName: string,
  resourceName: string,
): SdkResourcePath => {
  const namespaceProperty = toIdentifier(namespaceName, 'api')
  const resourceProperty = toIdentifier(resourceName, 'default')
  return {
    namespaceProperty,
    resourceProperty,
    isDirect: namespaceProperty === resourceProperty,
  }
}

/**
 * Print the call path of a method.
 * @param path - Path chosen for the method's resource.
 * @param methodName - Method name on the resource class.
 * @returns `sdk.items.listItems` for a direct resource, `sdk.items.headers1.listItemHeaders` for a nested one.
 */
export const sdkMethodCallPath = (
  path: SdkResourcePath,
  methodName: string,
): string =>
  path.isDirect
    ? `sdk.${path.namespaceProperty}.${methodName}`
    : `sdk.${path.namespaceProperty}.${path.resourceProperty}.${methodName}`
