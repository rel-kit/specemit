import { cva, type VariantProps } from 'class-variance-authority'
import type { HTMLAttributes } from 'react'

import { cn } from '../lib/utils'

const badgeVariants = cva('inline-flex min-h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-transparent px-2 text-xs font-bold leading-none transition-colors focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50', {
  defaultVariants: {
    variant: 'default',
  },
  variants: {
    variant: {
      default: 'bg-primary text-primary-foreground',
      destructive: 'bg-destructive text-destructive-foreground',
      outline: 'border-border bg-transparent text-foreground',
      secondary: 'bg-secondary text-secondary-foreground',
    },
  },
})

export type BadgeProps = HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof badgeVariants>

export const Badge = ({ className, variant, ...props }: BadgeProps) => (
  <div className={cn(badgeVariants({ variant }), className)} {...props} />
)

export { badgeVariants }
