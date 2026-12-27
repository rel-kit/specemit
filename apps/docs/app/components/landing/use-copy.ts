'use client'

/**
 * Copying text with a confirmation that clears itself, shared by the command
 * copy buttons and the agent prompt button.
 */
import { useEffect, useRef, useState } from 'react'

export type CopyState = 'idle' | 'copied' | 'failed'

/** How long the confirmation stays before the button returns to its label. */
const confirmationMs = 1600

/**
 * Copy one text to the clipboard.
 * @param text - Exact text to copy.
 * @returns The current state, a message for a polite live region, and the action.
 */
export const useCopy = (text: string) => {
  const [state, setState] = useState<CopyState>('idle')
  const [announcement, setAnnouncement] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const settle = (next: CopyState, message: string) => {
    clearTimeout(timer.current)
    setState(next)
    setAnnouncement(message)
    // Clearing the message lets the next copy of the same text be announced again.
    timer.current = setTimeout(() => {
      setState('idle')
      setAnnouncement('')
    }, confirmationMs)
  }

  const copy = () => {
    const clipboard =
      typeof navigator === 'undefined' ? undefined : navigator.clipboard
    if (!clipboard) {
      settle('failed', 'Couldn’t copy. Select the command and copy it.')
      return
    }
    clipboard.writeText(text).then(
      // A multi-line prompt is too long to read back in full.
      () =>
        settle('copied', text.includes('\n') ? 'Copied' : `Copied: ${text}`),
      () => settle('failed', 'Couldn’t copy. Select the command and copy it.'),
    )
  }

  return { state, announcement, copy }
}
