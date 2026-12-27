'use client'

/**
 * The landing hero: the sticky header (`hero-header.tsx`), then the page's
 * `h1`, one paragraph, a command slot and call-to-action buttons beside a
 * companion slot, stacked below `lg`. Every link, action and slot comes from
 * the app (see `hero-section-1.types.ts`), so the app decides what shows.
 * It has no background of its own, so the page's ground shows through. Nothing
 * animates on entrance.
 */
import { HeroActionLink, HeroHeader } from './hero-header'
import type { HeroSectionProps } from './hero-section-1.types'
export type * from './hero-section-1.types'
export { HeroHeader } from './hero-header'

/**
 * The landing hero.
 * @param props - Everything shown; see `HeroSectionProps`.
 * @returns The hero with its header.
 */
export function HeroSection({
  navItems,
  action,
  title,
  description,
  command,
  actions = [],
  secondaryAction,
  companion,
  controls,
}: HeroSectionProps) {
  return (
    <>
      <HeroHeader
        navItems={navItems}
        controls={controls}
        {...(action ? { action } : {})}
      />
      <section className="grid gap-10 border-b border-border px-5 py-12 md:px-8 md:py-16 lg:grid-cols-2 lg:items-center lg:gap-12">
        <div className="grid min-w-0 gap-6">
          <h1
            style={{ fontSize: 'clamp(2.25rem, 1.6rem + 2.4vw, 3.25rem)' }}
            className="text-balance font-bold leading-[1.08] tracking-tight"
          >
            {title}
          </h1>
          <p className="max-w-prose text-pretty text-lg leading-relaxed text-muted-foreground">
            {description}
          </p>
          {command}
          {actions.length > 0 || secondaryAction ? (
            <div className="flex flex-wrap gap-2">
              {actions.map((item) => (
                <HeroActionLink
                  key={item.href}
                  action={item}
                  size="lg"
                  className="min-h-11 rounded-md px-5 text-base"
                />
              ))}
              {secondaryAction}
            </div>
          ) : null}
        </div>
        {companion ? <div className="min-w-0">{companion}</div> : null}
      </section>
    </>
  )
}
