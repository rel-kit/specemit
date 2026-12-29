/**
 * Types of `tagGrouping.ts`: the outcome of stamping tag groups on parsed
 * operations, which the `SDK_GROUPED_BY_TAG` note reports.
 */

/** How the operations of one SDK were grouped in `tag` mode. */
export interface TagGroupingCounts {
  /** Operations placed under their first tag. */
  readonly grouped: number
  /** Distinct tag groups. */
  readonly groups: number
  /** Operations that carry no tag and kept their path-based place. */
  readonly untagged: number
  /** Operations whose first tag gave no group name and kept their path-based place. */
  readonly unusable: number
  /** The distinct tags that gave no group name, in document order. */
  readonly unusableTags: readonly string[]
}
