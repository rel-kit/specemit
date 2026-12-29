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
 * Names are handed out in two passes: every property whose own name is free
 * keeps it, then each remaining one gets the lowest numeric suffix that is
 * still free. `/items/headers` beside a resource literally called `headers1`
 * therefore becomes `headers2`.
 *
 * The same allocation decides the name a class, schema registry and file are
 * built from (issue 65): `/items/headers-1` beside `/items/headers1` would
 * repeat `Headers1Resource`, so it is renamed to its property, `headers11`.
 *
 * Siblings claim in the order `sdkPlacementGroups.ts` gives them, which
 * depends on their names and paths and never on where a path stands in the
 * document, so every generator that reads one contract picks the same names.
 *
 * `allocateSdkResourcePaths` is the single place this is decided. The parser
 * stamps its answer on every operation (`Operation.sdkResourcePath`), which
 * the SDK emitter, the docs pages, the examples and `getSdkMethodPath` read;
 * the docs preview runs it over the raw operations. Pure functions.
 */
import { toIdentifier } from './oopUtils'
import { claimIdentityNames, claimPropertyNames } from './sdkNameClaims'
import { groupPlacements, inClaimOrder, pairKey } from './sdkPlacementGroups'
import {
  resourceBaseMemberNames,
  sdkEntryMemberNames,
} from './resourceBaseMembers'
import type {
  PendingNamespace,
  ResourcePlacement,
  SdkResourcePath,
  SdkResourcePathLookup,
} from './sdkResourcePaths.types'

export { claimPropertyNames } from './sdkNameClaims'
export type {
  ResourcePlacement,
  SdkResourcePath,
  SdkResourcePathLookup,
} from './sdkResourcePaths.types'

/**
 * Choose the paths of one namespace's resources.
 * @param namespace - Namespace with its resources.
 * @param namespaceProperty - Property already chosen for the namespace.
 * @param namespaceName - Name the namespace's class and folder are built from when it had to be renamed; `undefined` when it keeps its own.
 * @returns The path of each resource, keyed like `namespace.resources`, the direct resource first.
 */
const namespacePaths = (
  namespace: PendingNamespace,
  namespaceProperty: string,
  namespaceName: string | undefined,
): [string, SdkResourcePath][] => {
  const entries = inClaimOrder([...namespace.resources.entries()])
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
  // The direct resource claims first and follows a renamed namespace.
  const ordered = direct ? [direct, ...nested] : nested
  const properties = direct ? [namespaceProperty, ...names] : names
  const renamed = claimIdentityNames(
    ordered.map(([, resource]) => resource.name),
    properties,
    'resource',
    direct ? namespaceName : undefined,
  )
  return ordered.map(([key], index): [string, SdkResourcePath] => [
    key,
    {
      namespaceProperty,
      // Invariant: `properties` has one entry per entry of `ordered`.
      resourceProperty: properties[index]!,
      isDirect: index === 0 && direct !== undefined,
      ...(namespaceName === undefined ? {} : { namespaceName }),
      ...(renamed[index] === undefined ? {} : { resourceName: renamed[index] }),
    },
  ])
}

/**
 * Choose the property names of every namespace and resource.
 * @param placements - One entry per operation of the SDK, in whatever order the caller has them.
 * @returns A lookup from namespace and resource name to the chosen path; the same for every order of the same placements.
 */
export const allocateSdkResourcePaths = (
  placements: readonly ResourcePlacement[],
): SdkResourcePathLookup => {
  const namespaces = inClaimOrder([
    ...groupPlacements(placements).entries(),
  ]).map(([, namespace]) => namespace)
  const properties = claimPropertyNames(
    namespaces.map((namespace) => namespace.original),
    new Set(sdkEntryMemberNames),
  )
  const renamed = claimIdentityNames(
    namespaces.map((namespace) => namespace.name),
    properties,
    'namespace',
  )
  const paths = new Map(
    namespaces.flatMap((namespace, index) =>
      // Invariant: `claimPropertyNames` returns one name per namespace.
      namespacePaths(namespace, properties[index]!, renamed[index]),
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
