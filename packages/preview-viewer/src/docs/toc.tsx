/** "On this page": the headings of the current page, shown from the `lg` breakpoint. */
import { cn } from '@specemit/ui/lib/utils'
import { Menu } from 'lucide-react'
import { useEffect, useRef, useState, type RefObject } from 'react'
import type { PageHeading } from '../markdown/blocks.types'
import { TocLine } from './toc-line'
import { buildTocPath, itemOffset, type TocPath } from './toc-path'
import { useActiveHeading } from './use-active-heading'

/**
 * Rebuild the line whenever the list changes size.
 * @param listRef - The rendered list.
 * @param headings - Headings it shows.
 * @returns The line, or `null` until it is measured.
 */
const useTocPath = (
  listRef: RefObject<HTMLElement | null>,
  headings: ReadonlyArray<PageHeading>,
): TocPath | null => {
  const [path, setPath] = useState<TocPath | null>(null)
  useEffect(() => {
    const list = listRef.current
    if (!list) return setPath(null)
    const observer = new ResizeObserver(() =>
      setPath(buildTocPath(list, headings)),
    )
    observer.observe(list)
    return () => observer.disconnect()
  }, [headings, listRef])
  return path
}

/** The heading list and its line. */
export const Toc = ({
  contentRef,
  headings,
  onSelectHeading,
}: {
  readonly contentRef: RefObject<HTMLElement | null>
  readonly headings: ReadonlyArray<PageHeading>
  readonly onSelectHeading: (id: string) => void
}) => {
  const listRef = useRef<HTMLOListElement>(null)
  const path = useTocPath(listRef, headings)
  const activeId = useActiveHeading(contentRef, headings)
  return (
    <aside className="min-w-0 overflow-auto bg-white px-4 pb-14 pt-10 max-lg:hidden">
      <h2 className="mb-3 flex items-center gap-2 text-[13px] font-semibold text-slate-600">
        <Menu aria-hidden="true" size={16} />
        On this page
      </h2>
      {headings.length === 0 ? (
        <p className="text-[13px] text-slate-500">No headings</p>
      ) : (
        <div className="relative">
          {path ? <TocLine activeId={activeId} path={path} /> : null}
          <ol className="relative" ref={listRef}>
            {headings.map(({ depth, id, text }) => (
              <li key={id}>
                <a
                  aria-current={id === activeId ? 'true' : undefined}
                  className={cn(
                    'relative block rounded py-1 pr-2 text-[13px] leading-snug text-slate-500 transition-colors [overflow-wrap:anywhere] hover:text-slate-950',
                    id === activeId && 'font-semibold text-slate-950',
                  )}
                  data-heading-id={id}
                  href={`#${id}`}
                  onClick={(event) => {
                    event.preventDefault()
                    onSelectHeading(id)
                  }}
                  style={{ paddingLeft: itemOffset(depth) }}
                >
                  {text}
                </a>
              </li>
            ))}
          </ol>
        </div>
      )}
    </aside>
  )
}
