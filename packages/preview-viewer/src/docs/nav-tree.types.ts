/** Types for `nav-tree.tsx`. */

/** Props every level of the tree passes down. */
export type NavProps = {
  readonly onSelect: (pageId: string) => void
  readonly selectedPageId: string
}
