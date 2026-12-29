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

  /** Raw path of the operation, such as `/items/headers-1/{id}`; it orders siblings that reduce to one identifier. */
  readonly path: string
}

/** The properties that lead from the SDK entry object to one resource. */
export type SdkResourcePath = {
  /** Property of the namespace on the entry class, such as `items`. */
  readonly namespaceProperty: string

  /** Property of the resource on its namespace class, such as `headers1`; equal to `namespaceProperty` for the direct resource. */
  readonly resourceProperty: string

  /** True when the resource is the namespace's direct resource, reached as `sdk.items` itself. */
  readonly isDirect: boolean

  /** Name the namespace's class and folder are built from instead of its own name; set only when an earlier namespace already produces the same class, folder or identifier. */
  readonly namespaceName?: string

  /** Name the resource's class, schema registry and files are built from instead of its own name; set only when an earlier sibling already produces one of them, or to follow a renamed namespace for its direct resource. */
  readonly resourceName?: string
}

/** Whether names are derived by the namespace rules or the resource rules. */
export type SdkNameKind = 'namespace' | 'resource'

/** Looks up the path chosen for a namespace and resource name; `undefined` for a pair that was not allocated. */
export type SdkResourcePathLookup = (
  namespaceName: string,
  resourceName: string,
) => SdkResourcePath | undefined

/** What a namespace and a resource have in common while names are being chosen. */
export interface PendingSibling {
  /** Name as the operations give it. */
  readonly name: string

  /** Identifier derived from the name. */
  readonly original: string

  /** Lowest raw path among the sibling's operations, by code unit. */
  readonly firstPath: string
}

/** A resource of one namespace while names are being chosen. */
export interface PendingResource extends PendingSibling {
  /** Method names of the resource's operations. */
  readonly operationNames: ReadonlySet<string>
}

/** A namespace while names are being chosen. */
export interface PendingNamespace extends PendingSibling {
  /** Resources by file segment. */
  readonly resources: Map<string, PendingResource>
}
