/** Opaque stable identifier for a documentation node. */
declare const docNodeIdBrand: unique symbol

/** A branded node identifier shared by browser contracts and renderers. */
export type DocNodeId = string & {
  /**
   * [doc node id brand] retained by the sdk documentation contract.
   */
  readonly [docNodeIdBrand]: 'DocNodeId'
}
