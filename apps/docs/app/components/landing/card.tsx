/** The hub's card (`@opendesigns/card`), under its own name so the shared card stays as is. */
import { cn } from '@specemit/ui/lib/utils'
import type { ComponentProps } from 'react'

type DivProps = ComponentProps<'div'>

export const Card = ({ className, ...props }: DivProps) => (
  <div
    className={cn(
      'flex min-w-0 flex-col gap-4 overflow-hidden rounded-[14px] bg-card pt-4 text-left text-sm text-card-foreground ring-1 ring-foreground/10',
      className,
    )}
    {...props}
  />
)
export const CardHeader = ({ className, ...props }: DivProps) => (
  <div className={cn('grid gap-1 px-4', className)} {...props} />
)
export const CardContent = ({ className, ...props }: DivProps) => (
  <div className={cn('min-w-0 px-4', className)} {...props} />
)
export const CardFooter = ({ className, ...props }: DivProps) => (
  <div
    className={cn(
      'mt-auto flex flex-wrap items-center gap-3 border-t border-border bg-muted/50 p-4',
      className,
    )}
    {...props}
  />
)
