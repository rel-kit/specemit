import type { Operation, Service } from '../../openapi/index'

/**
 * Json object contract used by SDK generation.
 */
export type JsonObject = Record<string, unknown>

/**
 * Resource operation contract used by SDK generation.
 */
export type ResourceOperation = {
  /**
   * Operation retained by the SDK generation contract.
   */
  operation: Operation

  /**
   * Service retained by the SDK generation contract.
   */
  service: Service
}

/**
 * Resource group contract used by SDK generation.
 */
export type ResourceGroup = {
  /**
   * Class name retained by the SDK generation contract.
   */
  className: string

  /**
   * File segment retained by the SDK generation contract.
   */
  fileSegment: string

  /**
   * Operations retained by the SDK generation contract.
   */
  operations: ResourceOperation[]

  /**
   * Property name retained by the SDK generation contract.
   */
  propertyName: string

  /**
   * Resource name retained by the SDK generation contract.
   */
  resourceName: string
}

/**
 * Namespace group contract used by SDK generation.
 */
export type NamespaceGroup = {
  /**
   * Class name retained by the SDK generation contract.
   */
  className: string

  /**
   * File segment retained by the SDK generation contract.
   */
  fileSegment: string

  /**
   * Namespace name retained by the SDK generation contract.
   */
  namespaceName: string

  /**
   * Property name retained by the SDK generation contract.
   */
  propertyName: string

  /**
   * Resources retained by the SDK generation contract.
   */
  resources: Map<string, ResourceGroup>
}
