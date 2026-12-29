/**
 * Files one operation into the namespace and resource groups the SDK emitter
 * writes its classes from. `buildGroups` in `oop.ts` calls
 * `addOperationToGroups` for every exported operation.
 *
 * The property names of a group come from the path the parser stamped on the
 * operation (`Operation.sdkResourcePath`, see `nestedResourceNames.ts`), so
 * the emitted fields match the call paths the docs and examples print. An
 * operation built by hand, without a stamp, falls back to the plain
 * identifiers of its namespace and resource. A namespace class is also kept
 * clear of the names `index.ts` imports and re-exports (`Client`, `Config`,
 * `Resource`), which a namespace such as `/client` would otherwise declare a
 * second time. The function mutates the map it is given and never throws.
 */
import type {
  Operation,
  Service,
} from '@specemit/sdk-generator-shared/openapi/common/interfaces/client'
import {
  getOperationNamespaceName,
  getOperationResourceName,
  toPascalIdentifier,
  toSdkFileSegment,
} from '@specemit/sdk-generator-shared/generator/generate/oopUtils'
import { unallocatedSdkResourcePath } from '@specemit/sdk-generator-shared/generator/generate/sdkResourcePaths'
import type { NamespaceGroup, ResourceGroup } from './oop.types'
import {
  responseValidationTypeExports,
  responseValidationValueExports,
} from './responseValidation'
import { transportTypeExports, transportValueExports } from './transportSource'

/**
 * Names `index.ts` imports or re-exports beside the namespace classes. A
 * namespace class of the same name would be declared twice there.
 */
const entryModuleNames: ReadonlySet<string> = new Set([
  'ApiError',
  'ApiResult',
  'AxiosOptions',
  'Client',
  'ClientHeaders',
  'ClientInterceptors',
  'Config',
  'FetchArgs',
  'FetchError',
  'FetchInput',
  'Logger',
  'RequestArgs',
  'RequestOptions',
  'Resource',
  ...transportValueExports,
  ...transportTypeExports,
  ...responseValidationValueExports,
  ...responseValidationTypeExports,
])

/**
 * Name the class of a namespace.
 * @param namespaceName - Namespace name, such as `items` or `client`.
 * @returns The Pascal-case name, with `Namespace` appended when `index.ts` already uses that name (`client` gives `ClientNamespace`).
 */
const namespaceClassName = (namespaceName: string): string => {
  const name = toPascalIdentifier(namespaceName, 'Api')
  return entryModuleNames.has(name) ? `${name}Namespace` : name
}

/**
 * Add an operation to its resource group, creating the groups on first use.
 * @param namespaces - Namespace groups by file segment; mutated.
 * @param service - Parsed service the operation belongs to.
 * @param operation - Operation to file.
 * @returns Nothing.
 */
export const addOperationToGroups = (
  namespaces: Map<string, NamespaceGroup>,
  service: Service,
  operation: Operation,
): void => {
  const namespaceName = getOperationNamespaceName(operation)
  const resourceName = getOperationResourceName(operation)
  const namespaceKey = toSdkFileSegment(namespaceName, 'api')
  const resourceKey = toSdkFileSegment(resourceName, 'default')
  const path =
    operation.sdkResourcePath ??
    unallocatedSdkResourcePath(namespaceName, resourceName)
  const namespace = namespaces.get(namespaceKey) ?? {
    className: namespaceClassName(namespaceName),
    fileSegment: namespaceKey,
    namespaceName,
    propertyName: path.namespaceProperty,
    resources: new Map<string, ResourceGroup>(),
  }
  const resource = namespace.resources.get(resourceKey) ?? {
    className: `${toPascalIdentifier(resourceName, 'Default')}Resource`,
    fileSegment: resourceKey,
    operations: [],
    propertyName: path.resourceProperty,
    resourceName,
  }
  resource.operations.push({ operation, service })
  namespace.resources.set(resourceKey, resource)
  namespaces.set(namespaceKey, namespace)
}
