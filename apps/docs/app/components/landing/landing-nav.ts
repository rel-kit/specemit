/**
 * Decides what the hero and its header link to, from the guide address the
 * page reads once. With no guide URL every target is an anchor on this page;
 * the guide adds an external link and becomes the main action. Pure data for
 * `HeroSection`; no rendering here.
 */
import type { HeroAction, HeroLink } from '@specemit/ui/hero-section-1'
import type { LandingNavigation } from './landing-nav.types'
export type * from './landing-nav.types'

const sectionLinks: ReadonlyArray<HeroLink> = [
  { label: 'Outputs', href: '#outputs' },
  { label: 'Workflow', href: '#workflow' },
  { label: 'Preview', href: '#preview' },
  { label: 'Compare', href: '#comparison' },
  { label: 'FAQ', href: '#faq' },
]

/**
 * Build the hero's links and actions.
 * @param guideUrl - Absolute guide URL from `readGuideUrl()`, or `undefined`.
 * @returns Navigation, the header action, the eyebrow and the hero buttons.
 */
export const landingNavigation = (
  guideUrl: string | undefined,
): LandingNavigation => {
  const guide = guideUrl
    ? { label: 'Read the guide', href: guideUrl }
    : undefined
  const outputs: HeroAction = { label: 'See the outputs', href: '#outputs' }
  return {
    navItems: sectionLinks,
    ...(guide ? { action: guide } : {}),
    eyebrow: { label: 'SDK · Docs · Scalar · Postman · MCP', href: '#outputs' },
    // The first button is the filled one; the rest are quieter.
    actions: [...(guide ? [guide] : []), outputs].map((item, index) => ({
      ...item,
      variant: index === 0 ? ('primary' as const) : ('outline' as const),
    })),
  }
}
