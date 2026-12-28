/**
 * Keeps the open view and page in the query string (`?view=mcp`,
 * `?page=pet/add-pet`), so a reload, a shared link and the browser's back
 * button all land on the same place. The hash stays free for headings.
 */
import { useCallback, useEffect, useState } from 'react'
import type { PreviewLocation, ViewId } from './use-location.types'
export type * from './use-location.types'

/** The views of the header, in display order. */
export const viewIds = [
  'docs',
  'reference',
  'scalar',
  'mcp',
  'postman',
] as const

/**
 * The address of a documentation page.
 * @param pageId - Page id.
 * @returns A query string relative to the site.
 */
export const pageHref = (pageId: string): string =>
  `?page=${encodeURIComponent(pageId).replaceAll('%2F', '/')}`

/**
 * Read the address bar.
 * @returns The named view and page.
 */
const readLocation = (): PreviewLocation => {
  const query = new URLSearchParams(window.location.search)
  return {
    view: viewIds.find((id) => id === query.get('view')),
    pageId: query.get('page') ?? undefined,
  }
}

/**
 * The current location and the two ways to change it.
 * @returns The location, and functions that open a view or a page and add a history entry.
 */
export const usePreviewLocation = () => {
  const [location, setLocation] = useState(readLocation)

  useEffect(() => {
    const restore = () => setLocation(readLocation())
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [])

  const go = useCallback((href: string) => {
    window.history.pushState(null, '', href)
    setLocation(readLocation())
  }, [])
  const openPage = useCallback((pageId: string) => go(pageHref(pageId)), [go])
  const openView = useCallback((view: ViewId) => go(`?view=${view}`), [go])
  return { location, openPage, openView }
}
