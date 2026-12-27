/**
 * Types for `landing-nav.ts`: the hero links and actions it derives from the
 * guide address.
 */
import type { HeroAction, HeroLink } from '@specemit/ui/hero-section-1'

/** The hero props `landingNavigation` decides. */
export interface LandingNavigation {
  /** Header and mobile-menu links, in order. */
  readonly navItems: ReadonlyArray<HeroLink>
  /** The header's one button; absent when there is nothing to promote. */
  readonly action?: HeroAction
  /** The pill above the headline. */
  readonly eyebrow: HeroLink
  /** Buttons under the hero paragraph, the first one filled. */
  readonly actions: ReadonlyArray<HeroAction>
}
