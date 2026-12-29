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
  getOperationNamespaceName,
  getOperationResourceName,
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
 * Describe the renames on the path of one stamped operation.
 * @param operation - Operation that carries its `sdkResourcePath`.
 * @returns A warning for a renamed namespace and one for a renamed nested resource, each keyed by the call path it reports so a caller can keep the first per path.
 */
const renamesOf = (operation: Operation): [string, GenerationIssue][] => {
  const chosen = operation.sdkResourcePath
  if (chosen === undefined) return []
  const plain = unallocatedSdkResourcePath(
    getOperationNamespaceName(operation),
    getOperationResourceName(operation),
  )
  const namespace = `sdk.${chosen.namespaceProperty}`
  const resource = `${namespace}.${chosen.resourceProperty}`
  const found: [string, GenerationIssue][] = []
  if (chosen.namespaceProperty !== plain.namespaceProperty)
    found.push([
      namespace,
      renameIssue(
        operation,
        `Namespace "${plain.namespaceProperty}" is named like a member the SDK entry class already has, so it is generated as "${chosen.namespaceProperty}": call ${namespace} instead of sdk.${plain.namespaceProperty}.`,
        {
          originalName: plain.namespaceProperty,
          generatedName: chosen.namespaceProperty,
        },
      ),
    ])
  if (!chosen.isDirect && chosen.resourceProperty !== plain.resourceProperty)
    found.push([
      resource,
      renameIssue(
        operation,
        `Resource "${plain.resourceProperty}" under "${plain.namespaceProperty}" is named like a member its namespace class already has, so it is generated as "${chosen.resourceProperty}": call ${resource} instead of ${namespace}.${plain.resourceProperty}.`,
        {
          originalName: plain.resourceProperty,
          generatedName: chosen.resourceProperty,
        },
      ),
    ])
  return found
}

/**
 * Stamp every operation with its resource path and collect the renames.
 * @param services - Services whose operations have their final names; each operation gains `sdkResourcePath`.
 * @returns One warning per renamed namespace or nested resource, in document order.
 */
export const assignSdkResourcePaths = (
  services: readonly Service[],
): GenerationIssue[] => {
  const operations = services.flatMap((service) => service.operations)
  const lookup = allocateSdkResourcePaths(
    operations.map((operation) => ({
      namespaceName: getOperationNamespaceName(operation),
      resourceName: getOperationResourceName(operation),
      operationName: operation.name,
    })),
  )
  const renames = new Map<string, GenerationIssue>()
  for (const operation of operations) {
    operation.sdkResourcePath = lookup(
      getOperationNamespaceName(operation),
      getOperationResourceName(operation),
    )
    for (const [path, issue] of renamesOf(operation))
      if (!renames.has(path)) renames.set(path, issue)
  }
  return [...renames.values()]
}
