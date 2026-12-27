/**
 * Decides what the header links to, from the guide address the page reads
 * once: the page's sections, and one button to the guide when there is one,
 * otherwise to the source repository. Pure data for `HeroHeader`.
 */
import type { HeroAction, HeroLink } from '@specemit/ui/hero-section-1'
import type { LandingNavigation } from './landing-nav.types'
export type * from './landing-nav.types'

const sectionLinks: ReadonlyArray<HeroLink> = [
  { label: 'Quick start', href: '#quick-start' },
  { label: 'Agents', href: '#agents' },
  { label: 'Outputs', href: '#outputs' },
  { label: 'Commands', href: '#commands' },
  { label: 'FAQ', href: '#faq' },
]

/** Where the source lives, as the published package's metadata names it. */
export const repositoryUrl = 'https://github.com/rel-kit/specemit'

/** The published package. */
export const packageUrl = 'https://www.npmjs.com/package/specemit'

/**
 * Build the header's links and button.
 * @param guideUrl - Absolute guide URL from `readGuideUrl()`, or `undefined`.
 * @returns Navigation and the header button.
 */
export const landingNavigation = (
  guideUrl: string | undefined,
): LandingNavigation => {
  const guide = guideUrl
    ? { label: 'Read the guide', href: guideUrl }
    : undefined
  return {
    navItems: sectionLinks,
    action: guide ?? {
      label: 'GitHub',
      href: repositoryUrl,
      variant: 'dark',
      icon: 'github',
    },
  }
}
