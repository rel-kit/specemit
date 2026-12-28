/** Remembers whether the desktop sidebar is collapsed, across reloads. */
import { useCallback, useState } from 'react'

/** `localStorage` key of the choice. */
const storageKey = 'specemit-generated-docs-sidebar-collapsed'

/**
 * The stored choice; storage can be blocked, which counts as expanded.
 * @returns `true` when the sidebar was left collapsed.
 */
const readCollapsed = (): boolean => {
  try {
    return window.localStorage.getItem(storageKey) === 'true'
  } catch {
    return false
  }
}

/**
 * The collapsed state of the sidebar.
 * @returns The state and a setter that also stores it.
 */
export const useSidebarCollapsed = () => {
  const [collapsed, setCollapsed] = useState(readCollapsed)
  const change = useCallback((next: boolean) => {
    setCollapsed(next)
    try {
      window.localStorage.setItem(storageKey, String(next))
    } catch {
      // Blocked storage only means the choice is not remembered.
    }
  }, [])
  return [collapsed, change] as const
}
