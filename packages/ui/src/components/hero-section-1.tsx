'use client'

/**
 * The landing hero: the sticky header (`hero-header.tsx`), then a centred
 * eyebrow pill, the page's `h1`, one paragraph, call-to-action buttons and a
 * companion slot. Every link, action and the companion come from the app (see
 * `hero-section-1.types.ts`), so the app decides what shows. Decorative layers
 * are `aria-hidden` and ignore the pointer; nothing animates on entrance.
 */
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { cn } from '../lib/utils'
import { HeroActionLink, HeroHeader } from './hero-header'
import { heroLinkFocus, scrollToHash } from './hero-header.helpers'
import type { HeroSectionProps } from './hero-section-1.types'
export type * from './hero-section-1.types'
export { HeroHeader } from './hero-header'

/**
 * The landing hero: header, eyebrow pill, the page's `h1`, one paragraph,
 * call-to-action buttons and the companion slot.
 * @param props - Everything shown; see `HeroSectionProps`.
 * @returns The hero with its header.
 */
export function HeroSection({
  navItems,
  action,
  eyebrow,
  title,
  description,
  actions = [],
  companion,
}: HeroSectionProps) {
  return (
    <>
      <HeroHeader navItems={navItems} {...(action ? { action } : {})} />
      <div className="overflow-hidden">
        <div
          aria-hidden
          className="z-[2] absolute inset-0 pointer-events-none isolate opacity-50 contain-strict hidden lg:block"
        >
          <div className="w-[35rem] h-[80rem] -translate-y-[350px] absolute left-0 top-0 -rotate-45 rounded-full bg-[radial-gradient(68.54%_68.72%_at_55.02%_31.46%,hsla(0,0%,85%,.08)_0,hsla(0,0%,55%,.02)_50%,hsla(0,0%,45%,0)_80%)]" />
          <div className="h-[80rem] absolute left-0 top-0 w-56 -rotate-45 rounded-full bg-[radial-gradient(50%_50%_at_50%_50%,hsla(0,0%,85%,.06)_0,hsla(0,0%,45%,.02)_80%,transparent_100%)] [translate:5%_-50%]" />
        </div>
        <section className="relative bg-gradient-to-b from-background via-background/95 to-transparent">
          <div className="relative pt-10 md:pt-14">
            <div
              aria-hidden
              className="absolute inset-0 -z-20 pointer-events-none"
            >
              <img
                src="https://ik.imagekit.io/lrigu76hy/tailark/night-background.jpg?updatedAt=1745733451120"
                alt=""
                className="absolute inset-x-0 top-56 -z-20 hidden lg:top-32 dark:block"
                width="3276"
                height="4095"
              />
            </div>
            <div
              aria-hidden
              className="absolute inset-0 -z-10 size-full pointer-events-none [background:radial-gradient(125%_125%_at_50%_100%,transparent_0%,var(--background)_75%)]"
            />
            <div className="mx-auto w-full max-w-[1110px] px-4 text-center sm:px-5 md:px-6">
              {eyebrow ? (
                <Link
                  href={eyebrow.href}
                  onClick={scrollToHash}
                  className={cn(
                    'hover:bg-background bg-muted group mx-auto flex w-fit max-w-full items-center gap-3 rounded-full border p-1 pl-4 shadow-md shadow-black/5 transition-colors duration-200 dark:border-t-white/5 dark:shadow-zinc-950',
                    heroLinkFocus,
                    'rounded-full',
                  )}
                >
                  <span className="text-foreground text-xs sm:text-sm">
                    {eyebrow.label}
                  </span>
                  <span
                    aria-hidden
                    className="flex size-6 shrink-0 rounded-full bg-background"
                  >
                    <ArrowRight className="m-auto size-3 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" />
                  </span>
                </Link>
              ) : null}
              <h1
                style={{ fontSize: 'clamp(2rem, 5vw, 3.75rem)' }}
                className="mx-auto mt-8 w-full max-w-4xl text-balance leading-[1.1] tracking-tight lg:mt-12"
              >
                {title}
              </h1>
              <p className="mx-auto mt-6 w-full max-w-3xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
                {description}
              </p>
              {actions.length > 0 ? (
                <div className="mt-8 flex flex-col items-center justify-center gap-2 sm:flex-row">
                  {actions.map((item) => (
                    <HeroActionLink
                      key={item.href}
                      action={item}
                      size="lg"
                      className="min-h-11 rounded-md px-5 text-base"
                    />
                  ))}
                </div>
              ) : null}
            </div>
            {companion ? (
              <div className="mx-auto mt-10 w-full max-w-2xl px-4 pb-10 sm:px-5 md:mt-12 md:px-6 md:pb-14">
                {companion}
              </div>
            ) : (
              <div className="pb-10 md:pb-14" />
            )}
          </div>
        </section>
      </div>
    </>
  )
}
