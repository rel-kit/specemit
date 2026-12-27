/**
 * Small non-visual helpers the landing hero and its header share: the focus
 * ring for links that are not buttons, and in-page anchor scrolling that keeps
 * the hash in the URL and skips the smooth scroll when the reader asked for
 * reduced motion.
 */
import type React from 'react'

/** Focus ring for links that are not buttons. */
export const heroLinkFocus =
  'rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * Scroll to an in-page anchor without a jump, and keep the hash in the URL.
 * @param event - Click on a link; links to other pages are left alone.
 */
export const scrollToHash = (event: React.MouseEvent<HTMLAnchorElement>) => {
  const hash = event.currentTarget.hash
  const target =
    hash && event.currentTarget.pathname === window.location.pathname
      ? document.getElementById(hash.slice(1))
      : null
  if (!target) return
  event.preventDefault()
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({
    behavior: reduce ? 'auto' : 'smooth',
    block: 'start',
  })
  window.history.replaceState(null, '', hash)
}
