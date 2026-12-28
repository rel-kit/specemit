/** Types for `sidebar.tsx`. */
import type { DocsData } from '../preview-data.types'

/** What each layout of the sidebar needs. */
export type SidebarProps = {
  readonly apiTitle: string
  readonly collapsed: boolean
  readonly docs: DocsData
  readonly onCollapsedChange: (collapsed: boolean) => void
  readonly onSelect: (pageId: string) => void
  readonly pageTitle: string
  readonly selectedPageId: string
}
