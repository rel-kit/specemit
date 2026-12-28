/**
 * Renders inline Markdown: code, bold text and links. A link to another page
 * selects it, a link to a heading scrolls to it, a web link opens in a new
 * tab, and a link the viewer does not trust becomes plain text.
 */
import type { MouseEvent, ReactNode } from 'react'
import { pageHref } from '../use-location'
import type { InlineLinks } from './inline.types'
import { unescapeMarkdown } from './text'
export type * from './inline.types'

/** An escaped character, bold text, a code span or a link; the group keeps them when splitting. */
const token = /(\\[!-/:-@[-`{-~]|\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g

/**
 * Whether a click should be left to the browser, such as open in a new tab.
 * @param event - The click.
 * @returns `true` when a modifier key is held.
 */
const isModified = (event: MouseEvent): boolean =>
  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey

/** One link of a paragraph, table cell or list item. */
const InlineLink = ({
  href,
  label,
  links,
}: {
  readonly href: string
  readonly label: string
  readonly links: InlineLinks
}) => {
  const target = links.resolve(href)
  if (!target) return label
  if (target.kind === 'external')
    return (
      <a href={target.href} rel="noreferrer noopener" target="_blank">
        {label}
      </a>
    )
  if (target.kind === 'heading') return <a href={`#${target.id}`}>{label}</a>
  return (
    <a
      href={pageHref(target.pageId)}
      onClick={(event) => {
        if (isModified(event)) return
        event.preventDefault()
        links.onSelectPage(target.pageId)
      }}
    >
      {label}
    </a>
  )
}

/** Inline Markdown as React nodes. */
export const Inline = ({
  children,
  links,
}: {
  readonly children: string
  readonly links: InlineLinks
}): ReactNode =>
  children.split(token).map((part, index) => {
    const key = `${index}:${part}`
    if (part.length > 2 && part.startsWith('`') && part.endsWith('`'))
      return <code key={key}>{part.slice(1, -1)}</code>
    if (part.length > 4 && part.startsWith('**') && part.endsWith('**'))
      return <strong key={key}>{unescapeMarkdown(part.slice(2, -2))}</strong>
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part)
    return link ? (
      <InlineLink
        href={unescapeMarkdown(link[2] ?? '')}
        key={key}
        label={unescapeMarkdown(link[1] ?? '')}
        links={links}
      />
    ) : (
      unescapeMarkdown(part)
    )
  })
