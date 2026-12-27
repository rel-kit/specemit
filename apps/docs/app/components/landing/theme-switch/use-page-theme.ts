import { useSyncExternalStore } from 'react'

const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })
  return () => observer.disconnect()
}

/**
 * The theme the page shows now, from the `dark` class on `<html>`.
 * @returns `light` on the server and for the first client render.
 */
export const usePageTheme = (): 'light' | 'dark' =>
  useSyncExternalStore(
    subscribe,
    () =>
      document.documentElement.classList.contains('dark') ? 'dark' : 'light',
    () => 'light',
  )
