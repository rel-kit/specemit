import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'

import { cn } from '../lib/utils'

const alertVariants = cva('relative grid w-full gap-1 rounded-md border px-4 py-3 text-sm text-foreground [&>svg]:size-4 [&>svg]:translate-y-0.5 [&>svg]:text-current', {
  defaultVariants: {
    variant: 'default',
  },
  variants: {
    variant: {
      default: 'bg-background',
      destructive: 'border-destructive/30 bg-destructive/5 text-destructive',
      warning: 'border-slate-300 bg-slate-50 text-slate-950',
    },
  },
})

export type AlertProps = HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof alertVariants>

export const Alert = ({ className, variant, ...props }: AlertProps) => (
  <div
    className={cn(alertVariants({ variant }), className)}
    role="alert"
    {...props}
  />
)

export const AlertTitle = ({
  className,
  ...props
}: HTMLAttributes<HTMLHeadingElement>) => (
  <h5 className={cn('m-0 text-sm font-bold leading-snug', className)} {...props} />
)

export const AlertDescription = ({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) => (
  <div className={cn('mt-1 text-sm leading-6 text-current', className)} {...props} />
)
