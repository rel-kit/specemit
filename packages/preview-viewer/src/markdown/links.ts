/**
 * Resolves the links of generated pages. Pages link to each other with
 * relative paths (`pet/add-pet`, `sdk-configuration`), which the viewer turns
 * into page selections; `#id` links scroll; web links open in a new tab. Any
 * other scheme, such as `javascript:`, is dropped. Pure and total.
 */
import type { DocsPage } from '../preview-data.types'
import type { LinkTarget } from './links.types'
export type * from './links.types'

/**
 * Reduce a link to the page id it would name.
 * @param href - Relative link.
 * @returns The id without folders of the site, groups, extension or query.
 */
const linkedPageId = (href: string): string =>
  href
    .replace(/[?#].*$/, '')
    .replace(/^(?:\.{0,2}\/)+/, '')
    .replace(/^docs\//, '')
    .replace(/^reference\//, '')
    .replace(/^\([^)]*\)\//, '')
    .replace(/\.mdx?$/i, '')
    .replace(/(^|\/)index$/, '')

/**
 * Decide what a link does.
 * @param href - The link as written.
 * @param pages - Pages of the site.
 * @returns The target, or `undefined` for a link that must not be followed.
 */
export const resolveLink = (
  href: string,
  pages: ReadonlyArray<DocsPage>,
): LinkTarget | undefined => {
  const trimmed = href.trim()
  if (/^(?:https?:\/\/|mailto:)/i.test(trimmed))
    return { kind: 'external', href: trimmed }
  if (trimmed.startsWith('#') && trimmed.length > 1)
    return { kind: 'heading', id: trimmed.slice(1) }
  if (/^[a-z][a-z\d+.-]*:|^\/\//i.test(trimmed)) return undefined
  const id = linkedPageId(trimmed)
  const page = pages.find((candidate) => candidate.id === (id || 'index'))
  return page && { kind: 'page', pageId: page.id }
}
