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
    className={cn(
      'focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-ring',
      action.variant === 'outline' && 'border border-foreground/25',
      action.variant === 'dark' && 'bg-foreground hover:bg-foreground/85',
      className,
    )}
  >
    <Link href={action.href} onClick={onClick ?? scrollToHash}>
      {action.icon === 'github' ? <GitHubMark /> : null}
      <span className="text-nowrap">{action.label}</span>
    </Link>
  </Button>
)

/**
 * The sticky header, one full-width bar that looks the same at every scroll
 * position: logo, the app's links (centred from `lg`), one optional
 * action, and below `lg` a sheet menu that closes when a link is followed.
 * @param props - Navigation links and the optional action.
 * @returns The page header.
 */
export const HeroHeader = ({
  navItems,
  action,
  className,
  controls,
}: HeroHeaderProps) => {
  const [menuState, setMenuState] = React.useState(false)

  React.useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)')
    const closeOnDesktop = () => desktop.matches && setMenuState(false)
    desktop.addEventListener('change', closeOnDesktop)
    return () => desktop.removeEventListener('change', closeOnDesktop)
  }, [])

  const closeAndScroll = (event: React.MouseEvent<HTMLAnchorElement>) => {
    setMenuState(false)
    scrollToHash(event)
  }

  return (
    <header>
      <nav
        aria-label="Main"
        className="fixed inset-x-0 top-0 z-20 h-16 border-b border-[color-mix(in_srgb,var(--foreground)_16%,var(--background))] bg-background"
      >
        <div
          className={cn(
            'mx-auto h-full w-full max-w-[1110px] px-4 sm:px-5 md:px-6',
            className,
          )}
        >
          <div className="relative flex h-full items-center justify-between gap-6">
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
                      'block py-2 text-muted-foreground transition-colors duration-150 hover:text-foreground',
                      heroLinkFocus,
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
            <div className="flex items-center gap-2">
              {controls}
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

/** The GitHub mark, decorative beside its label. */
const GitHubMark = () => (
  <svg
    aria-hidden="true"
    viewBox="0 0 16 16"
    fill="currentColor"
    className="size-4"
  >
    <path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z" />
  </svg>
)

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
