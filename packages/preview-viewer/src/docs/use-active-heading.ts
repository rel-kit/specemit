/** Reads the address's heading and follows which heading of the page is being read while its container scrolls. */
import { useEffect, useState, type RefObject } from 'react'
import type { PageHeading } from '../markdown/blocks.types'

/** Distance from the top at which a heading counts as reached. */
const activation = 96

/**
 * Find a heading element inside the page.
 * @param content - Scroll container.
 * @param id - Heading id.
 * @returns The element, if rendered.
 */
export const findHeading = (content: HTMLElement, id: string) =>
  content.querySelector<HTMLElement>(`#${CSS.escape(id)}`)

/**
 * The heading id an address names.
 * @param hash - `location.hash`, such as `#setup`.
 * @returns The decoded id; as written when it is not valid percent-encoding, and empty without a hash.
 */
export const headingFromHash = (hash: string): string => {
  const id = hash.slice(1)
  try {
    return decodeURIComponent(id)
  } catch {
    return id
  }
}

/**
 * The last heading at or above the reading position.
 * @param content - Scroll container of the page.
 * @param headings - Headings in page order.
 * @returns Its id; the first heading's before any is reached, `null` without headings.
 */
const headingInView = (
  content: HTMLElement,
  headings: ReadonlyArray<PageHeading>,
): string | null => {
  const top = content.getBoundingClientRect().top
  const atEnd =
    content.scrollTop + content.clientHeight >= content.scrollHeight - 4
  const limit = atEnd ? content.clientHeight : activation
  const reached = headings.filter(({ id }) => {
    const element = findHeading(content, id)
    return element && element.getBoundingClientRect().top - top <= limit
  })
  return (reached.at(-1) ?? headings[0])?.id ?? null
}

/**
 * Track the heading in view.
 * @param contentRef - Scroll container of the page.
 * @param headings - Headings in page order.
 * @returns The heading's id, or `null` on a page without headings.
 */
export const useActiveHeading = (
  contentRef: RefObject<HTMLElement | null>,
  headings: ReadonlyArray<PageHeading>,
): string | null => {
  const [active, setActive] = useState<string | null>(null)
  useEffect(() => {
    const content = contentRef.current
    if (!content) return
    let frame = 0
    const update = () => setActive(headingInView(content, headings))
    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }
    update()
    content.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      content.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [contentRef, headings])
  return active
}
