/**
 * Stamps every operation with the property names that lead to its resource
 * and reports each name that had to change (issue 58). `/items/headers` is
 * reached as `sdk.items.headers1` when `ItemsResource` extends a direct
 * resource and so inherits a `headers` member; a namespace called `client`
 * becomes `sdk.client1` beside the entry class's own `client`.
 *
 * The names are chosen by `allocateSdkResourcePaths` in the shared package
 * from all operations at once. `postProcessClient` calls
 * `assignSdkResourcePaths` once, after operation names are final, so the SDK
 * emitter, the docs pages and the examples all read the same stamped answer.
 * This module reads the names an operation has on its own
 * (`placedNamespaceName`, `placedResourceName`): once stamped, the general
 * getters return the allocation's renamed names instead.
 * The allocation ignores the `services.filter` option: an operation that is
 * filtered out can still reserve a name, which costs a suffix and never a
 * duplicate member. The function mutates the operations it is given and
 * returns the warnings; it throws nothing.
 */
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import type {
  Operation,
  Service,
} from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import {
  placedNamespaceName,
  placedResourceName,
} from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import {
  allocateSdkResourcePaths,
  unallocatedSdkResourcePath,
} from '@specemit/sdk-generator-shared/generator/generate/sdkResourcePaths'
import { operationPointer } from '../../openapi/common/parser/parseLocation'

/** Code of the warning a renamed namespace or resource property is reported under. */
export const nestedResourceRenameCode = 'SDK_RESOURCE_NAME_DISAMBIGUATED'

/**
 * Build the warning for one renamed property.
 * @param operation - First operation reached through the property; it locates the warning.
 * @param message - Sentence naming the original and the generated call path.
 * @param names - The property name before and after the rename.
 * @returns A non-blocking warning.
 */
const renameIssue = (
  operation: Operation,
  message: string,
  names: { originalName: string; generatedName: string },
): GenerationIssue => ({
  blocking: false,
  code: nestedResourceRenameCode,
  message,
  severity: 'warning',
  details: names,
  sourceLocation: {
    kind: 'operation',
    operationName: operation.name,
    pointer: operationPointer(operation.path, operation.method),
  },
})

/**
 * The plain and the chosen path of one stamped operation.
 * @param operation - Operation that carries its `sdkResourcePath`.
 * @returns `undefined` for an unstamped operation; otherwise the chosen path, the path its own names would give, and the two call paths.
 */
const pathsOf = (operation: Operation) => {
  const chosen = operation.sdkResourcePath
  if (chosen === undefined) return undefined
  const plain = unallocatedSdkResourcePath(
    placedNamespaceName(operation),
    placedResourceName(operation),
  )
  const namespace = `sdk.${chosen.namespaceProperty}`
  return {
    chosen,
    plain,
    namespace,
    resource: `${namespace}.${chosen.resourceProperty}`,
  }
}

/**
 * Pick the lower of two spellings of one name.
 * @param known - Spelling recorded so far, if there is one.
 * @param name - Spelling another operation gives.
 * @returns The one that sorts first by code unit, so the choice does not depend on document order.
 */
const lowest = (known: string | undefined, name: string): string =>
  known === undefined || name < known ? name : known

/**
 * Record who keeps each plain name.
 * @param operations - Stamped operations.
 * @returns The raw name of every namespace and nested resource that was not renamed, by its call path (`sdk.items.headers1` to `headers1`).
 */
const plainNameHolders = (
  operations: readonly Operation[],
): ReadonlyMap<string, string> => {
  const holders = new Map<string, string>()
  for (const operation of operations) {
    const paths = pathsOf(operation)
    if (paths === undefined) continue
    const { chosen, plain, namespace, resource } = paths
    if (chosen.namespaceProperty === plain.namespaceProperty)
      holders.set(
        namespace,
        lowest(holders.get(namespace), placedNamespaceName(operation)),
      )
    if (!chosen.isDirect && chosen.resourceProperty === plain.resourceProperty)
      holders.set(
        resource,
        lowest(holders.get(resource), placedResourceName(operation)),
      )
  }
  return holders
}

/**
 * Describe the renames on the path of one stamped operation.
 * @param operation - Operation that carries its `sdkResourcePath`.
 * @param holders - Result of `plainNameHolders` for the whole SDK.
 * @returns A warning for a renamed namespace and one for a renamed nested resource, each keyed by the call path it reports so a caller can keep the first per path. The sentence names the sibling that keeps the plain name when there is one, and otherwise the class member that has it.
 */
const renamesOf = (
  operation: Operation,
  holders: ReadonlyMap<string, string>,
): [string, GenerationIssue][] => {
  const paths = pathsOf(operation)
  if (paths === undefined) return []
  const { chosen, plain, namespace, resource } = paths
  const found: [string, GenerationIssue][] = []
  if (chosen.namespaceProperty !== plain.namespaceProperty) {
    const taken = `sdk.${plain.namespaceProperty}`
    const sibling = holders.get(taken)
    const message =
      sibling === undefined
        ? `Namespace "${plain.namespaceProperty}" is named like a member the SDK entry class already has, so it is generated as "${chosen.namespaceProperty}": call ${namespace} instead of ${taken}.`
        : `Namespace "${placedNamespaceName(operation)}" reduces to "${plain.namespaceProperty}", the name of the namespace "${sibling}", so it is generated as "${chosen.namespaceProperty}": call ${namespace}; ${taken} is "${sibling}".`
    found.push([
      namespace,
      renameIssue(operation, message, {
        originalName: plain.namespaceProperty,
        generatedName: chosen.namespaceProperty,
      }),
    ])
  }
  if (!chosen.isDirect && chosen.resourceProperty !== plain.resourceProperty) {
    const taken = `${namespace}.${plain.resourceProperty}`
    const sibling = holders.get(taken)
    const message =
      sibling === undefined
        ? `Resource "${plain.resourceProperty}" under "${plain.namespaceProperty}" is named like a member its namespace class already has, so it is generated as "${chosen.resourceProperty}": call ${resource} instead of ${taken}.`
        : `Resource "${placedResourceName(operation)}" under "${chosen.namespaceProperty}" reduces to "${plain.resourceProperty}", the name of its sibling "${sibling}", so it is generated as "${chosen.resourceProperty}": call ${resource}; ${taken} is "${sibling}".`
    found.push([
      resource,
      renameIssue(operation, message, {
        originalName: plain.resourceProperty,
        generatedName: chosen.resourceProperty,
      }),
    ])
  }
  return found
}

/**
 * Stamp every operation with its resource path and collect the renames.
 * @param services - Services whose operations have their final names; each operation gains `sdkResourcePath`.
 * @returns One warning per renamed namespace or nested resource, in the order the document first reaches each; the wording of a warning does not depend on that order.
 */
export const assignSdkResourcePaths = (
  services: readonly Service[],
): GenerationIssue[] => {
  const operations = services.flatMap((service) => service.operations)
  const lookup = allocateSdkResourcePaths(
    operations.map((operation) => ({
      namespaceName: placedNamespaceName(operation),
      resourceName: placedResourceName(operation),
      operationName: operation.name,
      path: operation.path,
    })),
  )
  for (const operation of operations)
    operation.sdkResourcePath = lookup(
      placedNamespaceName(operation),
      placedResourceName(operation),
    )
  const holders = plainNameHolders(operations)
  // The warning of a path comes from its lowest operation, so its text does not depend on document order.
  const renames = new Map<string, { from: string; issue: GenerationIssue }>()
  for (const operation of operations) {
    const from = `${operation.path} ${operation.method}`
    for (const [path, issue] of renamesOf(operation, holders)) {
      const known = renames.get(path)
      if (known === undefined || from < known.from)
        renames.set(path, { from, issue })
    }
  }
  return [...renames.values()].map(({ issue }) => issue)
}
