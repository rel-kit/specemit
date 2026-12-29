/**
 * Types of `sdkResourcePaths.ts`, which decides the property names that lead
 * from the SDK entry object to a resource.
 */

/** Where one operation lives, before any property name is chosen. */
export type ResourcePlacement = {
  /** Namespace name: the first static path segment, or `api`. */
  readonly namespaceName: string

  /** Resource name: the operation's tag or second static path segment. */
  readonly resourceName: string

  /** Method name the operation has on its resource class. */
  readonly operationName: string
}

/** The properties that lead from the SDK entry object to one resource. */
export type SdkResourcePath = {
  /** Property of the namespace on the entry class, such as `items`. */
  readonly namespaceProperty: string

  /** Property of the resource on its namespace class, such as `headers1`; equal to `namespaceProperty` for the direct resource. */
  readonly resourceProperty: string

  /** True when the resource is the namespace's direct resource, reached as `sdk.items` itself. */
  readonly isDirect: boolean
}

/** Looks up the path chosen for a namespace and resource name; `undefined` for a pair that was not allocated. */
export type SdkResourcePathLookup = (
  namespaceName: string,
  resourceName: string,
) => SdkResourcePath | undefined

/** A resource of one namespace while names are being chosen. */
export interface PendingResource {
  /** Identifier derived from the resource name. */
  readonly original: string

  /** Method names of the resource's operations. */
  readonly operationNames: Set<string>
}

/** A namespace while names are being chosen. */
export interface PendingNamespace {
  /** Identifier derived from the namespace name. */
  readonly original: string

  /** Resources by file segment, in first-seen order. */
  readonly resources: Map<string, PendingResource>
}
