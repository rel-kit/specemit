'use client'

/** One switch for everything on the page that keeps moving by itself (WCAG 2.2.2). */
import { cn } from '@specemit/ui/lib/utils'
import { Pause, Play } from 'lucide-react'
import type { ReactNode } from 'react'
import { createContext, useContext, useState } from 'react'
import { PreviewMotionProvider, useMotionPaused } from './motion-boundary'

const Toggle = createContext<() => void>(() => undefined)

export const MotionControl = ({ children }: { children: ReactNode }) => {
  const [paused, setPaused] = useState(false)
  return (
    <Toggle.Provider value={() => setPaused((value) => !value)}>
      <PreviewMotionProvider paused={paused}>{children}</PreviewMotionProvider>
    </Toggle.Provider>
  )
}

export const MotionToggle = ({ className }: { className?: string }) => {
  const paused = useMotionPaused()
  const toggle = useContext(Toggle)
  const Icon = paused ? Play : Pause
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={paused ? 'Play animations' : 'Pause animations'}
      className={cn(
        'inline-flex size-9 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:hidden',
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
    </button>
  )
}
