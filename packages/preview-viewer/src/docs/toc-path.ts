/**
 * Measures the "On this page" list and builds the line drawn beside it: one
 * SVG path that steps in for deeper headings, and where each heading's
 * segment starts and ends along it.
 */
import type { PageHeading } from '../markdown/blocks.types'
import type { Measured, TocPath, TocSegment } from './toc-path.types'
export type * from './toc-path.types'

/**
 * Left offset of the line beside a heading.
 * @param depth - Heading level.
 * @returns Pixels.
 */
const lineOffset = (depth: number): number => {
  if (depth <= 2) return 8
  return depth === 3 ? 16 : 24
}

/**
 * Left padding of a heading's link.
 * @param depth - Heading level.
 * @returns Pixels.
 */
export const itemOffset = (depth: number): number => lineOffset(depth) + 20

/**
 * Measure one link of the list.
 * @param list - The list element.
 * @param heading - Heading the link names.
 * @returns Its box, or nothing when the list has no such link.
 */
const measure = (list: HTMLElement, heading: PageHeading): Measured[] => {
  const link = list.querySelector<HTMLElement>(
    `a[data-heading-id="${CSS.escape(heading.id)}"]`,
  )
  if (!link) return []
  const styles = getComputedStyle(link)
  return [
    {
      id: heading.id,
      x: lineOffset(heading.depth) + 0.5,
      top: link.offsetTop + Number.parseFloat(styles.paddingTop),
      bottom:
        link.offsetTop +
        link.clientHeight -
        Number.parseFloat(styles.paddingBottom),
    },
  ]
}

/**
 * The path through every measured heading.
 * @param items - Measured headings in page order.
 * @returns SVG path data.
 */
const pathThrough = (items: ReadonlyArray<Measured>): string =>
  items
    .map(({ x, top, bottom }, index) => {
      const before = items[index - 1]
      return before
        ? ` C ${before.x} ${top - 4} ${x} ${before.bottom + 4} ${x} ${top} L${x} ${bottom}`
        : `M${x} ${top} L${x} ${bottom}`
    })
    .join('')

/**
 * Find how far along the path each heading's segment ends.
 * @param items - Measured headings in page order.
 * @param d - SVG path data through them.
 * @returns One segment per heading.
 */
const segmentsOf = (
  items: ReadonlyArray<Measured>,
  d: string,
): TocSegment[] => {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', d)
  const total = path.getTotalLength()
  let end = items[0]?.top ?? 0
  let previousBottom = end
  return items.map(({ id, top, bottom }) => {
    let start = end + (top - previousBottom)
    while (start < total && path.getPointAtLength(start).y < top) start += 1
    end = start + bottom - top
    previousBottom = bottom
    return { id, top, bottom, lineEnd: end }
  })
}

/**
 * Build the line for the rendered list.
 * @param list - The list element.
 * @param headings - Headings it shows.
 * @returns The line, or `null` when the list is hidden or empty.
 */
export const buildTocPath = (
  list: HTMLElement,
  headings: ReadonlyArray<PageHeading>,
): TocPath | null => {
  // Below `lg` the list is hidden; its boxes are empty and give negative heights.
  if (list.clientHeight === 0) return null
  const items = headings.flatMap((heading) => measure(list, heading))
  if (items.length === 0) return null
  const d = pathThrough(items)
  return {
    d,
    width: Math.max(...items.map(({ x }) => x)) + 8,
    height: Math.max(...items.map(({ bottom }) => bottom)),
    segments: segmentsOf(items, d),
  }
}
