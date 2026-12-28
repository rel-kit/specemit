/** The previous and next cards under a documentation page. */
import { cn } from '@specemit/ui/lib/utils'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { DocsData, DocsPage } from '../preview-data.types'
import { orderedPages, pageSummary } from './navigation'

/** One card. */
const PageCard = ({
  direction,
  onSelect,
  page,
}: {
  readonly direction: 'next' | 'previous'
  readonly onSelect: (pageId: string) => void
  readonly page: DocsPage
}) => {
  const isNext = direction === 'next'
  const label = isNext ? 'Next' : 'Previous'
  const Icon = isNext ? ChevronRight : ChevronLeft
  const side = isNext ? 'justify-self-end' : 'justify-self-start'
  return (
    <button
      aria-label={`${label} page: ${page.title}`}
      className={cn(
        'group grid min-h-28 w-full min-w-0 cursor-pointer grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] gap-2 rounded-lg border border-slate-200 bg-white p-4 text-sm transition hover:border-slate-300 hover:bg-slate-50 hover:shadow-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950',
        isNext ? 'text-right' : 'text-left',
      )}
      onClick={() => onSelect(page.id)}
      type="button"
    >
      <span
        className={cn(
          'inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-500 transition group-hover:text-slate-700',
          side,
          isNext && 'flex-row-reverse',
        )}
      >
        <Icon aria-hidden="true" className="shrink-0" size={14} />
        {label}
      </span>
      <span
        className={cn(
          'line-clamp-2 max-w-[32ch] text-[15px] font-semibold leading-5 text-slate-950',
          side,
        )}
      >
        {page.title}
      </span>
      <span
        className={cn(
          'max-w-full truncate font-mono text-[12px] leading-5 text-slate-500',
          side,
        )}
      >
        {pageSummary(page)}
      </span>
    </button>
  )
}

/** The cards for the pages before and after the current one. */
export const PageLinks = ({
  docs,
  onSelect,
  pageId,
}: {
  readonly docs: DocsData
  readonly onSelect: (pageId: string) => void
  readonly pageId: string
}) => {
  const pages = orderedPages(docs)
  const index = pages.findIndex((page) => page.id === pageId)
  const previous = index > 0 ? pages[index - 1] : undefined
  const next = index >= 0 ? pages[index + 1] : undefined
  if (!previous && !next) return null
  return (
    <nav
      aria-label="Previous and next page"
      className={cn(
        'mx-auto mt-14 grid w-full max-w-[860px] gap-4 border-t border-slate-200 pt-6',
        previous && next ? 'grid-cols-2 max-md:grid-cols-1' : 'grid-cols-1',
      )}
    >
      {previous ? (
        <PageCard direction="previous" onSelect={onSelect} page={previous} />
      ) : null}
      {next ? (
        <PageCard direction="next" onSelect={onSelect} page={next} />
      ) : null}
    </nav>
  )
}
