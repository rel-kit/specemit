import type { ReactNode } from 'react'

type LandingShellProps = {
  children: ReactNode
  footer: ReactNode
}

/**
 * The page's grid lines, a step darker than `border` so they stay crisp beside
 * the dots. Opaque, because they are drawn over the sections' own borders.
 */
const line = 'bg-[color-mix(in_srgb,var(--foreground)_16%,var(--background))]'

/**
 * A horizontal grid line from one window edge to the other, over the dots.
 * It sits exactly on its parent's top or bottom border; the parent must be
 * positioned.
 */
export const PageLine = ({ edge }: { edge: 'top' | 'bottom' }) => (
  <span
    aria-hidden="true"
    className={`pointer-events-none absolute left-1/2 h-px w-screen -translate-x-1/2 ${line} ${edge === 'top' ? '-top-px' : '-bottom-px'}`}
  />
)

// Reserves the fixed header's height and draws the line under it.
const HeaderSpacer = () => (
  <div className="relative h-16 border-b border-border">
    <PageLine edge="bottom" />
  </div>
)

/** Round dots on a 16px grid: 4px wide, because smaller ones render as squares. Only ever behind empty space, never behind text. */
const dots =
  '[background-image:radial-gradient(circle_at_center,color-mix(in_srgb,var(--foreground)_5%,transparent)_1.5px,transparent_2.25px)] [background-size:16px_16px]'

/**
 * The page margin on one side of the content column: dots out to the window
 * edge, and the line where they meet the column. Both are anchored to
 * the column, so the two sides mirror each other at any window width.
 */
const Margin = ({ side }: { side: 'left' | 'right' }) => (
  <div
    aria-hidden="true"
    className={`pointer-events-none absolute inset-y-0 w-screen ${dots} ${side === 'left' ? 'right-full bg-right-top' : 'left-full bg-left-top'}`}
  >
    <div
      className={`absolute inset-y-0 w-px ${line} ${side === 'left' ? 'right-0' : 'left-0'}`}
    />
  </div>
)

/** Where the lines of a band cross the column edge. The circles are 11px, an odd size, so they centre on the 1px lines. */
const joints = [
  '-left-1.5 -top-1.5',
  '-right-1.5 -top-1.5',
  '-left-1.5 -bottom-1.5',
  '-right-1.5 -bottom-1.5',
] as const

/**
 * A plain white band between two sections, from window edge to window edge
 * between two lines that run its full width.
 */
export const SectionBand = () => (
  <div aria-hidden="true" className="relative h-24 border-b border-border">
    <div className="absolute inset-y-0 left-1/2 w-screen -translate-x-1/2 bg-background" />
    <span className={`absolute inset-y-0 -left-px w-px ${line}`} />
    <span className={`absolute inset-y-0 -right-px w-px ${line}`} />
    <PageLine edge="top" />
    <PageLine edge="bottom" />
    {joints.map((position) => (
      <span
        key={position}
        className={`absolute z-[1] size-[11px] max-[1124px]:hidden rounded-full border border-[color-mix(in_srgb,var(--foreground)_16%,var(--background))] bg-background ${position}`}
      />
    ))}
  </div>
)

/**
 * The page ground and content column: a plain column for reading, with dots in
 * the margins on both sides out to the window edge.
 */
export const LandingShell = ({ children, footer }: LandingShellProps) => (
  <main className="min-h-screen overflow-x-clip bg-background text-foreground">
    <div className="relative mx-auto min-h-screen w-full max-w-[1110px]">
      <Margin side="left" />
      <Margin side="right" />
      <HeaderSpacer />
      {children}
      {footer}
    </div>
  </main>
)
