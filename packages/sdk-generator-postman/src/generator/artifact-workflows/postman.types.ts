/**
 * Collection change contract used by postman conversion.
 */
export type CollectionChange = {
  /**
   * Kind retained by the postman conversion contract.
   */
  kind: 'added' | 'changed' | 'removed' | 'retained'

  /**
   * Identity retained by the postman conversion contract.
   */
  identity: string

  /**
   * Name retained by the postman conversion contract.
   */
  name: string

  /**
   * Pointer retained by the postman conversion contract.
   */
  pointer: string

  /**
   * Before retained by the postman conversion contract.
   */
  before?: string

  /**
   * After retained by the postman conversion contract.
   */
  after?: string

  /**
   * Custom content retained by the postman conversion contract.
   */
  customContent: string[]
}

import type {
  exportPostman,
  syncPostmanCollection,
  serializeCanonicalOpenApiEffect,
} from './postman'

/** Import/export adapter operations use one substitutable Effect contract. */
export interface PostmanServiceShape {
  /**
   * Export retained by the postman conversion contract.
   */
  readonly export: typeof exportPostman

  /**
   * Sync retained by the postman conversion contract.
   */
  readonly sync: typeof syncPostmanCollection

  /**
   * Serialize retained by the postman conversion contract.
   */
  readonly serialize: typeof serializeCanonicalOpenApiEffect
}
