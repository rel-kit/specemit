/**
 * Documentation node field contract used by sdk documentation.
 */
export type DocumentationNodeField = 'title' | 'summary' | 'description'

/**
 * Documentation operation identity input contract used by sdk documentation.
 */
export interface DocumentationOperationIdentityInput {
  /**
   * Method retained by the sdk documentation contract.
   */
  readonly method: string

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  readonly operationId?: string | null | undefined

  /**
   * Path retained by the sdk documentation contract.
   */
  readonly path: string
}

/**
 * Documentation operation identity contract used by sdk documentation.
 */
export interface DocumentationOperationIdentity {
  /**
   * Key retained by the sdk documentation contract.
   */
  readonly key: string | undefined

  /**
   * Method path retained by the sdk documentation contract.
   */
  readonly methodPath: string | undefined

  /**
   * Choose source operationId naming when enabled, retaining collision resolution.
   */
  readonly operationId: string | undefined

  /**
   * Source retained by the sdk documentation contract.
   */
  readonly source: 'operation-id' | 'method-path' | 'ambiguous'
}

/**
 * Documentation node id input contract used by sdk documentation.
 */
export type DocumentationNodeIdInput =
  | {
      /**
       * Field retained by the sdk documentation contract.
       */
      readonly field: DocumentationNodeField

      /**
       * Kind retained by the sdk documentation contract.
       */
      readonly kind: 'overview'
    }
  | {
      /**
       * Field retained by the sdk documentation contract.
       */
      readonly field: Extract<DocumentationNodeField, 'title' | 'description'>

      /**
       * Kind retained by the sdk documentation contract.
       */
      readonly kind: 'tag'

      /**
       * Tag retained by the sdk documentation contract.
       */
      readonly tag: string
    }
  | {
      /**
       * Field retained by the sdk documentation contract.
       */
      readonly field: DocumentationNodeField

      /**
       * Kind retained by the sdk documentation contract.
       */
      readonly kind: 'operation'

      /**
       * Operation key retained by the sdk documentation contract.
       */
      readonly operationKey: string
    }
