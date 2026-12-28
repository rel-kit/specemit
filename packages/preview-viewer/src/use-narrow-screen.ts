/** Whether the window is below Tailwind's `md` breakpoint, updated on resize. */
import { useSyncExternalStore } from 'react'

/** Just below `md`. */
const query = '(max-width: 47.99rem)'

/**
 * Listen for the breakpoint being crossed.
 * @param onChange - Called when it is.
 * @returns A function that stops listening.
 */
const subscribe = (onChange: () => void) => {
  const media = window.matchMedia(query)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

/**
 * Follow the breakpoint.
 * @returns `true` on phones and narrow panes.
 */
export const useNarrowScreen = (): boolean =>
  useSyncExternalStore(subscribe, () => window.matchMedia(query).matches)
