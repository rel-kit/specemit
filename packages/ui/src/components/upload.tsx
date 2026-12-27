import { UploadCloud } from 'lucide-react'
import type { HTMLAttributes, ReactNode } from 'react'

import { cn } from '../lib/utils'

export type UploadDropAreaProps = HTMLAttributes<HTMLDivElement> & {
  description?: ReactNode
  icon?: ReactNode
  title: ReactNode
}

export const UploadDropArea = ({
  children,
  className,
  description,
  icon,
  title,
  ...props
}: UploadDropAreaProps) => (
  <div className={cn('grid min-h-44 justify-items-center gap-3 rounded-md border border-dashed border-slate-300 bg-background p-6 text-center text-foreground', className)} {...props}>
    <div className="inline-flex size-10 items-center justify-center rounded-full bg-secondary text-primary" aria-hidden="true">
      {icon ?? <UploadCloud size={22} strokeWidth={1.8} />}
    </div>
    <div className="grid gap-1">
      <div className="text-[15px] font-bold leading-snug">{title}</div>
      {description ? (
        <div className="text-sm leading-6 text-muted-foreground">
          {description}
        </div>
      ) : null}
    </div>
    {children}
  </div>
)
