/** Types for `use-location.ts`: the views of the header and what the address names. */
import type { viewIds } from './use-location'

/** One view of the header. */
export type ViewId = (typeof viewIds)[number]

/** What the address names; both parts may be missing or stale. */
export type PreviewLocation = {
  readonly view: ViewId | undefined
  readonly pageId: string | undefined
}
