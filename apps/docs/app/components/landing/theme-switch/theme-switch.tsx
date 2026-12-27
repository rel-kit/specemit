'use client'

/**
 * The header's light and dark switch: the hub's `kk-switch-button` (KokonutUI,
 * MIT, see LICENSE.txt), icon only, which also remembers the choice. The new
 * theme spreads from the button as a circle; without View Transitions, or with
 * reduced motion, it switches at once. `theme-script.ts` applies the theme
 * before first paint.
 */
import { cn } from '@specemit/ui/lib/utils'
import type { MouseEvent } from 'react'
import { useId, useRef } from 'react'
import { flushSync } from 'react-dom'
import { themeStorageKey } from './theme-script'
import { usePageTheme } from './use-page-theme'

const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'
const EASE_IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)'
const EASE_REVEAL = 'cubic-bezier(0.4, 0, 0.2, 1)'
const REVEAL_ATTR = 'data-theme-reveal'
const REVEAL_STYLE_ID = 'kokonut-theme-reveal'
const REVEAL_CSS = `html[${REVEAL_ATTR}]::view-transition-old(root),html[${REVEAL_ATTR}]::view-transition-new(root){animation:none;mix-blend-mode:normal}`

const RAY_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315]
const RAYS = RAY_ANGLES.map((deg) => {
  const rad = (deg * Math.PI) / 180
  const at = (r: number) => ({
    x: Number((12 + r * Math.cos(rad)).toFixed(2)),
    y: Number((12 + r * Math.sin(rad)).toFixed(2)),
  })
  return { deg, from: at(7.5), to: at(10) }
})

// Each part's light look is its base class and its dark look a `dark:` class,
// so the server render (theme unknown) matches the client. Clicking animates
// from the old computed values to the new ones with WAAPI, which keeps
// working when a provider disables CSS transitions while it swaps themes.
const ANIMATED_PROPS = ['opacity', 'scale', 'translate', 'filter'] as const

type Snapshot = Map<Element, Keyframe>

function snapshot(elements: Element[]): Snapshot {
  const map: Snapshot = new Map()
  for (const el of elements) {
    const style = getComputedStyle(el)
    const frame: Keyframe = { offset: 0 }
    for (const prop of ANIMATED_PROPS) {
      frame[prop] = style.getPropertyValue(prop)
    }
    map.set(el, frame)
    for (const animation of el.getAnimations()) {
      animation.cancel()
    }
  }
  return map
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function ensureRevealStyle() {
  if (document.getElementById(REVEAL_STYLE_ID)) {
    return
  }
  const style = document.createElement('style')
  style.id = REVEAL_STYLE_ID
  style.textContent = REVEAL_CSS
  document.head.appendChild(style)
}

function timing(el: Element, toDark: boolean): KeyframeAnimationOptions {
  const { part, index = '0' } = (el as HTMLElement | SVGElement).dataset
  const i = Number(index)
  switch (part) {
    case 'ray':
      // Rays retract one after another; on the way back they wait for the
      // bite to clear first.
      return {
        delay: toDark ? i * 18 : 140 + i * 22,
        duration: 260,
        easing: EASE_OUT,
      }
    case 'bite':
      return { delay: toDark ? 60 : 0, duration: 380, easing: EASE_IN_OUT }
    case 'disc':
      return { delay: toDark ? 40 : 0, duration: 380, easing: EASE_OUT }
    default:
      return { duration: 240, easing: EASE_OUT }
  }
}

function morph(from: Snapshot, toDark: boolean) {
  if (prefersReducedMotion()) {
    return
  }
  for (const [el, frame] of from) {
    el.animate([frame, {}], { ...timing(el, toDark), fill: 'backwards' })
  }
}

/** The part of the View Transitions API used here; the project's TypeScript DOM types predate it. */
type RevealTransition = { ready: Promise<void>; finished: Promise<void> }
type RevealDocument = Document & {
  activeViewTransition?: unknown
  startViewTransition?: (update: () => void) => RevealTransition
}

let revealRunning = false

function revealFrom(button: HTMLElement, apply: () => void) {
  const doc = document as RevealDocument
  if (
    typeof doc.startViewTransition !== 'function' ||
    prefersReducedMotion() ||
    revealRunning ||
    doc.activeViewTransition
  ) {
    apply()
    return
  }

  const rect = button.getBoundingClientRect()
  const x = rect.left + rect.width / 2
  const y = rect.top + rect.height / 2
  const radius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y),
  )
  const root = document.documentElement

  ensureRevealStyle()
  root.setAttribute(REVEAL_ATTR, '')
  revealRunning = true

  let transition: RevealTransition
  try {
    transition = doc.startViewTransition(() => flushSync(apply))
  } catch {
    root.removeAttribute(REVEAL_ATTR)
    revealRunning = false
    apply()
    return
  }

  transition.ready
    .then(() => {
      root.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${radius}px at ${x}px ${y}px)`,
          ],
        },
        {
          duration: 500,
          easing: EASE_REVEAL,
          pseudoElement: '::view-transition-new(root)',
        },
      )
    })
    .catch(() => {
      // Skipped or aborted (e.g. a page navigation started a transition).
    })

  transition.finished
    .catch(() => {
      // The theme is already applied by the time a transition can fail.
    })
    .finally(() => {
      root.removeAttribute(REVEAL_ATTR)
      revealRunning = false
    })
}

/** Remember the choice; private browsing may refuse, and the switch still works. */
const saveTheme = (theme: 'light' | 'dark') => {
  try {
    window.localStorage.setItem(themeStorageKey, theme)
  } catch {
    // The choice then lasts until the page reloads.
  }
}

export const ThemeSwitch = ({ className }: { className?: string }) => {
  const maskId = `${useId()}-moon`
  const iconRef = useRef<SVGSVGElement>(null)
  const theme = usePageTheme()

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    const root = document.documentElement
    const toDark = !root.classList.contains('dark')
    revealFrom(event.currentTarget, () => {
      const before = snapshot([
        ...(iconRef.current?.querySelectorAll('[data-part]') ?? []),
      ])
      root.classList.toggle('dark', toDark)
      saveTheme(toDark ? 'dark' : 'light')
      morph(before, toDark)
    })
  }

  return (
    <button
      type="button"
      aria-label="Dark theme"
      aria-pressed={theme === 'dark'}
      onClick={handleClick}
      className={cn(
        'inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none lg:size-8',
        className,
      )}
    >
      <svg
        aria-hidden="true"
        className="pointer-events-none shrink-0 overflow-visible"
        fill="none"
        height={16}
        ref={iconRef}
        viewBox="0 0 24 24"
        width={16}
      >
        <mask id={maskId}>
          <rect fill="white" height="32" width="32" x="-4" y="-4" />
          <circle
            className="translate-x-[10px] -translate-y-[10px] dark:translate-x-0 dark:translate-y-0"
            cx="17"
            cy="7"
            data-part="bite"
            fill="black"
            r="7.5"
          />
        </mask>
        <g mask={`url(#${maskId})`}>
          <circle
            className="origin-[12px_12px] [transform-box:view-box] dark:scale-[1.8]"
            cx="12"
            cy="12"
            data-part="disc"
            fill="currentColor"
            r="4.75"
          />
        </g>
        <g stroke="currentColor" strokeLinecap="round" strokeWidth="2">
          {RAYS.map((ray, index) => (
            <line
              className="origin-[12px_12px] [transform-box:view-box] dark:scale-50 dark:opacity-0"
              data-index={index}
              data-part="ray"
              key={ray.deg}
              x1={ray.from.x}
              x2={ray.to.x}
              y1={ray.from.y}
              y2={ray.to.y}
            />
          ))}
        </g>
      </svg>
    </button>
  )
}
