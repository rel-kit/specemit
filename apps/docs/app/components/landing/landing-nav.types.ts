/**
 * Types for `landing-nav.ts`: the header links and button it derives from the
 * guide address.
 */
import type { HeroAction, HeroLink } from '@specemit/ui/hero-section-1'

/** The header props `landingNavigation` decides. */
export interface LandingNavigation {
  /** Header and mobile-menu links, in order. */
  readonly navItems: ReadonlyArray<HeroLink>
  /** The header's one button: the guide, or the repository without one. */
  readonly action: HeroAction
}
