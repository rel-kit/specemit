'use client'

/**
 * The landing hero's sticky header and the call-to-action button the hero
 * shares with it. `hero-section-1.tsx` renders the
 * header and re-exports it; links and the action come from the app.
 */
import { Menu, X } from 'lucide-react'
import Link from 'next/link'
import React from 'react'
import { cn } from '../lib/utils'
import { Button } from './button'
import { heroLinkFocus, scrollToHash } from './hero-header.helpers'
import type {
  HeroActionLinkProps,
  HeroHeaderProps,
} from './hero-section-1.types'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from './sheet'

/**
 * One call-to-action button of the hero or its header.
 * @param props - The action, plus an optional click handler and class.
 * @returns A button-styled link.
 */
export const HeroActionLink = ({
  action,
  className,
  onClick,
  size,
}: HeroActionLinkProps) => (
  <Button
    asChild
    size={size ?? 'default'}
    variant={action.variant === 'outline' ? 'outline' : 'default'}
    className={className ?? ''}
  >
    <Link href={action.href} onClick={onClick ?? scrollToHash}>
      <span className="text-nowrap">{action.label}</span>
    </Link>
  </Button>
)

/**
 * The sticky header: logo, the app's links (centred from `lg`), one optional
 * action, and below `lg` a sheet menu that closes when a link is followed.
 * @param props - Navigation links and the optional action.
 * @returns The page header.
 */
export const HeroHeader = ({ navItems, action }: HeroHeaderProps) => {
  const [menuState, setMenuState] = React.useState(false)
  const [isScrolled, setIsScrolled] = React.useState(false)

  React.useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)')
    const closeOnDesktop = () => desktop.matches && setMenuState(false)
    const handleScroll = () => setIsScrolled(window.scrollY > 50)
    desktop.addEventListener('change', closeOnDesktop)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => {
      desktop.removeEventListener('change', closeOnDesktop)
      window.removeEventListener('scroll', handleScroll)
    }
  }, [])

  const closeAndScroll = (event: React.MouseEvent<HTMLAnchorElement>) => {
    setMenuState(false)
    scrollToHash(event)
  }

  return (
    <header>
      <nav aria-label="Main" className="fixed top-0 inset-x-0 z-20 w-full px-2">
        <div
          className={cn(
            'mx-auto w-full max-w-[1110px] bg-background px-4 sm:px-5 md:px-6 transition-[margin,border-color,box-shadow] duration-300 motion-reduce:transition-none',
            isScrolled &&
              'mt-2 bg-background/95 border border-border backdrop-blur rounded-2xl shadow-sm',
          )}
        >
          <div className="relative flex items-center justify-between gap-6 py-3 lg:py-4">
            <Link
              href="/"
              aria-label="Specemit home"
              className={cn('flex items-center', heroLinkFocus)}
            >
              <Logo />
            </Link>
            <ul className="absolute inset-0 m-auto hidden size-fit gap-8 text-sm lg:flex">
              {navItems.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={scrollToHash}
                    className={cn(
                      'block text-muted-foreground transition-colors duration-150 hover:text-foreground',
                      heroLinkFocus,
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-2">
              {action ? (
                <HeroActionLink
                  action={action}
                  size="sm"
                  className="hidden lg:inline-flex"
                />
              ) : null}
              <Sheet open={menuState} onOpenChange={setMenuState}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11 lg:hidden"
                    aria-label="Open menu"
                  >
                    <Menu data-icon="inline-start" />
                  </Button>
                </SheetTrigger>
                <SheetContent
                  side="right"
                  style={{ width: 'min(22rem, 88vw)' }}
                  className="overflow-y-auto"
                  overlayClassName="backdrop-blur-sm"
                  showCloseButton={false}
                >
                  <SheetHeader className="pr-16">
                    <SheetTitle>
                      <Logo />
                    </SheetTitle>
                    <SheetDescription className="sr-only">
                      Sections
                    </SheetDescription>
                  </SheetHeader>
                  <SheetClose asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="absolute right-3 top-3 size-11"
                      aria-label="Close menu"
                    >
                      <X data-icon="inline-start" />
                    </Button>
                  </SheetClose>
                  <nav aria-label="Mobile" className="flex flex-col gap-1 px-4">
                    {navItems.map((item) => (
                      <SheetClose asChild key={item.href}>
                        <Link
                          href={item.href}
                          onClick={closeAndScroll}
                          className="rounded-md px-3 py-3 text-muted-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring"
                        >
                          {item.label}
                        </Link>
                      </SheetClose>
                    ))}
                  </nav>
                  {action ? (
                    <SheetFooter>
                      <HeroActionLink
                        action={action}
                        onClick={closeAndScroll}
                      />
                    </SheetFooter>
                  ) : null}
                </SheetContent>
              </Sheet>
            </div>
          </div>
        </div>
      </nav>
    </header>
  )
}

/** The Specemit mark and name; the mark is decorative. */
const Logo = () => (
  <span className="flex items-center gap-2 font-semibold">
    <img
      src="/brand/specemit-mark.svg"
      alt=""
      aria-hidden="true"
      className="h-7 w-auto object-contain dark:invert"
    />
    <span>Specemit</span>
  </span>
)
