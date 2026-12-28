/** Lookups over the Docs navigation: page order, search entries and which group holds a page. */
import type { DocsData, DocsNavItem, DocsPage } from '../preview-data.types'
import type { SearchEntry } from './navigation.types'
export type * from './navigation.types'

/**
 * The line under a page's title in search and in the previous/next cards.
 * @param page - Page.
 * @returns Method and path for an operation, otherwise the file.
 */
export const pageSummary = (page: DocsPage): string =>
  page.operation ? `${page.operation.method} ${page.operation.path}` : page.file

/**
 * Page ids of the navigation, depth first.
 * @param items - Sidebar entries.
 * @returns Ids of the pages; a group adds only its pages.
 */
const orderedIds = (items: ReadonlyArray<DocsNavItem>): string[] =>
  items.flatMap((item) =>
    item.children ? orderedIds(item.children) : [item.id],
  )

/**
 * Pages in sidebar order.
 * @param docs - Navigation and pages.
 * @returns The pages the navigation lists.
 */
export const orderedPages = (docs: DocsData): DocsPage[] =>
  orderedIds(docs.navigation).flatMap(
    (id) => docs.pages.find((page) => page.id === id) ?? [],
  )

/**
 * Whether a sidebar entry is, or contains, a page.
 * @param item - Sidebar entry.
 * @param pageId - Page id.
 * @returns `true` when the page is in this branch.
 */
export const containsPage = (item: DocsNavItem, pageId: string): boolean =>
  item.children
    ? item.children.some((child) => containsPage(child, pageId))
    : item.id === pageId

/**
 * Search entries in sidebar order.
 * @param docs - Navigation and pages.
 * @returns One entry per page; the whole page text is searchable.
 */
export const searchEntries = (docs: DocsData): SearchEntry[] =>
  orderedPages(docs).map((page) => ({
    pageId: page.id,
    title: page.title,
    description: pageSummary(page),
    text: `${page.title} ${pageSummary(page)} ${page.operation?.operationId ?? ''} ${page.operation?.tag ?? ''} ${page.markdown}`.toLowerCase(),
  }))

/**
 * How well an entry fits a query.
 * @param entry - Entry whose text holds the query.
 * @param wanted - Lower-case query.
 * @returns 0 for a match in the title, 1 in method and path, 2 in the text.
 */
const rank = (entry: SearchEntry, wanted: string): number => {
  if (entry.title.toLowerCase().includes(wanted)) return 0
  return entry.description.toLowerCase().includes(wanted) ? 1 : 2
}

/**
 * Entries that match a query, best first: title, then method and path, then text.
 * @param entries - All entries.
 * @param query - What was typed.
 * @returns Matches, or the first eight entries for an empty query.
 */
export const matchEntries = (
  entries: ReadonlyArray<SearchEntry>,
  query: string,
): SearchEntry[] => {
  const wanted = query.trim().toLowerCase()
  if (wanted === '') return entries.slice(0, 8)
  return entries
    .filter((entry) => entry.text.includes(wanted))
    .sort((a, b) => rank(a, wanted) - rank(b, wanted))
}
