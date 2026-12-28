/** Types for `inline.tsx`. */
import type { LinkTarget } from './links.types'

/** What inline links need from the page around them. */
export type InlineLinks = {
  /** Decides what a link does. */
  readonly resolve: (href: string) => LinkTarget | undefined
  /** Opens a page. */
  readonly onSelectPage: (pageId: string) => void
}
