import type { ReactNode } from 'react'

type SectionMarkerProps = {
  children: ReactNode
}

export const SectionMarker = ({ children }: SectionMarkerProps) => (
  <p className="flex items-center gap-2 text-[11px] font-bold uppercase text-muted-foreground">
    <span className="h-4 border-l-2 border-primary" />
    <span className="text-primary">[</span>
    {children}
    <span className="text-primary">]</span>
  </p>
)
