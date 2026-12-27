import type { ReactNode } from 'react'

type LandingShellProps = {
  children: ReactNode
  footer: ReactNode
  header: ReactNode
}

export const EdgeMarks = () => (
  <>
    <span className="absolute -left-px -top-px size-2 border-l border-t border-primary" />
    <span className="absolute -right-px -top-px size-2 border-r border-t border-primary" />
    <span className="absolute -bottom-px -left-px size-2 border-b border-l border-primary" />
    <span className="absolute -bottom-px -right-px size-2 border-b border-r border-primary" />
  </>
)

// Keeps the reference-style center seam visible without adding global CSS.
const SectionSeparator = () => (
  <div className="flex h-14 w-full border-b border-border bg-background/80">
    <div className="h-full w-1/2 border-r border-border" />
    <div className="h-full w-1/2" />
  </div>
)

export const LandingShell = ({
  children,
  footer,
  header,
}: LandingShellProps) => (
  <main className="min-h-screen bg-muted text-foreground [background-image:linear-gradient(color-mix(in_srgb,var(--foreground)_4%,transparent)_1px,transparent_1px),linear-gradient(90deg,color-mix(in_srgb,var(--foreground)_4%,transparent)_1px,transparent_1px)] [background-size:32px_32px]">
    {header}
    <div className="mx-auto w-full max-w-[1110px] border-x border-border">
      <SectionSeparator />
      {children}
    </div>
    {footer}
  </main>
)
