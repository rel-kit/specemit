'use client'

/**
 * The copy control beside every command on the landing page. A real
 * `<button>`: it writes the exact command text to the clipboard, swaps its
 * icon and label to "Copied" for 1.6 seconds, and announces the result in a
 * polite live region so screen-reader users hear it too. When the clipboard is
 * unavailable or refuses, it says so and how to copy by hand. The label area
 * keeps one width in every state so nothing beside it moves.
 */
import { Check, Copy, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

type CopyState = 'idle' | 'copied' | 'failed'

/** How long the confirmation stays before the button returns to "Copy". */
const confirmationMs = 1600

const labels: Record<CopyState, string> = {
  idle: 'Copy',
  copied: 'Copied',
  failed: 'Failed',
}

type CopyButtonProps = {
  /** Exact text placed on the clipboard. */
  text: string
  /** Accessible name; names what is copied, e.g. "Copy npx specemit". */
  label: string
  /** Extra classes for placement. */
  className?: string
}

/**
 * Copy one command.
 * @param props - The text to copy, the button's accessible name and placement classes.
 * @returns The button and its live region.
 */
export const CopyButton = ({ text, label, className }: CopyButtonProps) => {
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
      () => settle('copied', `Copied: ${text}`),
      () => settle('failed', 'Couldn’t copy. Select the command and copy it.'),
    )
  }

  const Icon = state === 'copied' ? Check : state === 'failed' ? X : Copy

  return (
    <>
      <button
        type="button"
        aria-label={label}
        data-state={state}
        onClick={copy}
        className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-sm border border-border bg-background px-2.5 text-xs font-semibold text-foreground transition-[transform,background-color] duration-150 hover:bg-muted active:scale-[0.97] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[state=copied]:text-primary data-[state=failed]:text-destructive ${className ?? ''}`}
      >
        <Icon aria-hidden="true" className="size-3.5" />
        {/* Every label is stacked in one cell so the width never changes. */}
        <span aria-hidden="true" className="grid">
          {(Object.keys(labels) as CopyState[]).map((key) => (
            <span
              key={key}
              className={`col-start-1 row-start-1 ${key === state ? '' : 'invisible'}`}
            >
              {labels[key]}
            </span>
          ))}
        </span>
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {announcement}
      </span>
    </>
  )
}
