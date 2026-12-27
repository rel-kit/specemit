/**
 * Public name collision contract used by SDK generation.
 */
export interface PublicNameCollision {
  /**
   * Count retained by the SDK generation contract.
   */
  count: number

  /**
   * Normalized name retained by the SDK generation contract.
   */
  normalizedName: string

  /**
   * Original names retained by the SDK generation contract.
   */
  originalNames: string[]
}

/**
 * Public name resolution contract used by SDK generation.
 */
export interface PublicNameResolution {
  /**
   * Collision index retained by the SDK generation contract.
   */
  collisionIndex: number

  /**
   * Has collision retained by the SDK generation contract.
   */
  hasCollision: boolean

  /**
   * Original name retained by the SDK generation contract.
   */
  originalName: string

  /**
   * Public name retained by the SDK generation contract.
   */
  publicName: string

  /**
   * Normalized name retained by the SDK generation contract.
   */
  normalizedName: string
}
