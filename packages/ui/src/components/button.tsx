import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import * as React from 'react'
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react'

import { cn } from '../lib/utils'

const buttonStyleVariants = cva(
  'inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md border border-transparent text-sm font-bold leading-none transition-all outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-4',
  {
    defaultVariants: {
      size: 'default',
      variant: 'primary',
    },
    variants: {
      size: {
        default: 'h-9 px-4 py-2 has-[>svg]:px-3',
        xs: 'h-6 gap-1 rounded-md px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*=size-])]:size-3',
        sm: 'h-8 gap-1.5 rounded-md px-3 has-[>svg]:px-2.5',
        lg: 'h-10 rounded-md px-6 has-[>svg]:px-4',
        icon: 'size-9',
        'icon-xs': 'size-6 rounded-md [&_svg:not([class*=size-])]:size-3',
        'icon-sm': 'size-8',
        'icon-lg': 'size-10',
      },
      variant: {
        default: 'bg-primary !text-primary-foreground hover:bg-primary/90',
        destructive:
          'bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:bg-destructive/60 dark:focus-visible:ring-destructive/40',
        ghost:
          'hover:bg-accent hover:text-accent-foreground dark:hover:bg-accent/50',
        link: 'text-primary underline-offset-4 hover:underline',
        outline:
          'border bg-background shadow-xs hover:bg-accent hover:text-accent-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50',
        primary: 'bg-primary !text-primary-foreground hover:bg-primary/90',
        secondary: 'bg-secondary text-secondary-foreground hover:bg-secondary/80',
      },
    },
  },
)

type ButtonOwnProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> & {
  asChild?: boolean
  className?: string
  href?: string
} & VariantProps<typeof buttonStyleVariants>

export type ButtonProps = ButtonOwnProps
export type Button = ButtonProps

export const buttonVariants = ({
  className,
  size = 'default',
  variant = 'primary',
}: {
  className?: string | undefined
  size?: ButtonOwnProps['size']
  variant?: ButtonOwnProps['variant']
} = {}): string =>
  cn(buttonStyleVariants({ size, variant }), className)

export const Button = React.forwardRef<
  HTMLButtonElement | HTMLAnchorElement,
  ButtonProps
>((props, ref) => {
  const {
    asChild = false,
    children,
    className,
    disabled,
    href,
    size = 'default',
    variant = 'primary',
  } = props
  const classes = buttonVariants({ className, size, variant })
  if (href) {
    const {
      asChild: _asChild,
      children: _children,
      className: _className,
      disabled: _disabled,
      href: _href,
      size: _size,
      variant: _variant,
      ...anchorProps
    } = props

    if (asChild) {
      return (
        <Slot className={classes} ref={ref} {...anchorProps}>
          {children}
        </Slot>
      )
    }

    return (
      <a
        aria-disabled={disabled || undefined}
        className={classes}
        href={href}
        ref={ref as React.Ref<HTMLAnchorElement>}
        {...(anchorProps as AnchorHTMLAttributes<HTMLAnchorElement>)}
      >
        {children}
      </a>
    )
  }

  const {
    asChild: _asChild,
    children: _children,
    className: _className,
    href: _href,
    size: _size,
    type = 'button',
    variant: _variant,
    ...buttonProps
  } = props

  if (asChild) {
    return (
      <Slot className={classes} {...buttonProps}>
        {children}
      </Slot>
    )
  }

  return (
    <button
      className={classes}
      disabled={disabled}
      ref={ref as React.Ref<HTMLButtonElement>}
      type={type}
      {...buttonProps}
    >
      {children}
    </button>
  )
})

Button.displayName = 'Button'
