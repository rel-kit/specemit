/**
 * The Docs view: sidebar, page and "On this page". The page column is the
 * scroll container at every width, so the sidebar bar of narrow screens stays
 * in place and never shrinks.
 */
import { cn } from '@specemit/ui/lib/utils'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { DocsPage } from '../docs/docs-page'
import { PageLinks } from '../docs/page-links'
import { DocsSidebar } from '../docs/sidebar'
import { useSidebarCollapsed } from '../docs/sidebar-state'
import { Toc } from '../docs/toc'
import { findHeading, headingFromHash } from '../docs/use-active-heading'
import { parseMarkdown } from '../markdown/blocks'
import { resolveLink } from '../markdown/links'
import { parsePageSource } from '../markdown/text'
import type { DocsData, DocsPage as DocsPageData } from '../preview-data.types'
import { useNarrowScreen } from '../use-narrow-screen'

/**
 * Scroll to the address's heading, or to the top of a newly opened page.
 * @param pageId - The open page.
 * @returns A ref for the scroll container, and a function that scrolls to a heading.
 */
const usePageScroll = (pageId: string) => {
  const contentRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const show = () => {
      const content = contentRef.current
      const id = headingFromHash(window.location.hash)
      const heading = content && id ? findHeading(content, id) : null
      if (heading) heading.scrollIntoView()
      else content?.scrollTo({ top: 0 })
    }
    show()
    window.addEventListener('hashchange', show)
    return () => window.removeEventListener('hashchange', show)
  }, [pageId])
  const showHeading = useCallback((id: string) => {
    const content = contentRef.current
    const heading = content ? findHeading(content, id) : null
    if (!heading) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    heading.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth' })
    window.history.replaceState(null, '', `#${id}`)
  }, [])
  return { contentRef, showHeading }
}

/**
 * Parse a page and resolve its links.
 * @param page - The open page.
 * @param pages - Pages of the site.
 * @param onSelectPage - Opens another page.
 * @returns The page's source fields, its blocks and headings, and its links.
 */
const usePageContent = (
  page: DocsPageData,
  pages: DocsData['pages'],
  onSelectPage: (pageId: string) => void,
) => {
  const source = useMemo(() => parsePageSource(page.markdown), [page.markdown])
  const parsed = useMemo(() => parseMarkdown(source.body), [source])
  const links = useMemo(
    () => ({
      resolve: (href: string) => resolveLink(href, pages),
      onSelectPage,
    }),
    [pages, onSelectPage],
  )
  return { source, parsed, links }
}

/** The Docs view of one page. */
export const DocsView = ({
  apiTitle,
  docs,
  onSelectPage,
  page,
}: {
  readonly apiTitle: string
  readonly docs: DocsData
  readonly onSelectPage: (pageId: string) => void
  readonly page: DocsPageData
}) => {
  const [collapsed, setCollapsed] = useSidebarCollapsed()
  const narrow = useNarrowScreen()
  const { contentRef, showHeading } = usePageScroll(page.id)
  const { source, parsed, links } = usePageContent(
    page,
    docs.pages,
    onSelectPage,
  )
  return (
    <section
      aria-label="Documentation"
      className={cn(
        'relative grid min-h-0 flex-1 bg-white max-md:grid-cols-[minmax(0,1fr)] max-md:grid-rows-[auto_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]',
        collapsed
          ? 'md:grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_220px]'
          : 'md:grid-cols-[260px_minmax(0,1fr)] lg:grid-cols-[280px_minmax(0,1fr)_220px]',
      )}
    >
      <DocsSidebar
        apiTitle={apiTitle}
        collapsed={collapsed}
        docs={docs}
        narrow={narrow}
        onCollapsedChange={setCollapsed}
        onSelect={onSelectPage}
        pageTitle={page.title}
        selectedPageId={page.id}
      />
      <div
        className="min-w-0 overflow-auto px-16 py-16 [scrollbar-width:none] max-md:px-5 max-md:py-8 [&_:is(h2,h3,h4)]:scroll-mt-4 [&::-webkit-scrollbar]:hidden"
        ref={contentRef}
      >
        <DocsPage
          key={page.id}
          links={links}
          page={page}
          parsed={parsed}
          source={source}
        />
        <PageLinks docs={docs} onSelect={onSelectPage} pageId={page.id} />
      </div>
      <Toc
        contentRef={contentRef}
        headings={parsed.headings}
        key={page.id}
        onSelectHeading={showHeading}
      />
    </section>
  )
}
