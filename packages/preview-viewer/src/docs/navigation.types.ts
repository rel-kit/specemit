/** Types for `navigation.ts`. */

/** One search result. */
export type SearchEntry = {
  readonly pageId: string
  readonly title: string
  readonly description: string
  /** Lower-case text the query is matched against. */
  readonly text: string
}
