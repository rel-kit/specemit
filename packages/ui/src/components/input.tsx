import type { InputHTMLAttributes } from 'react'
import { forwardRef } from 'react'

import { cn } from '../lib/utils'

export type InputProps = InputHTMLAttributes<HTMLInputElement>

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      className={cn(
        'flex min-h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground transition-[color,box-shadow] outline-none file:mr-3 file:border-0 file:bg-transparent file:font-bold file:text-foreground placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      ref={ref}
      type={type}
      {...props}
    />
  ),
)

Input.displayName = 'Input'
