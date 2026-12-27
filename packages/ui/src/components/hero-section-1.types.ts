/**
 * Props for the landing hero and its sticky header. The app owns every link,
 * call-to-action and the companion beside the headline, so the shared hero
 * carries no product copy and no knowledge of which features are enabled.
 */
import type { MouseEvent, ReactNode } from 'react'

/** A link in the header, the mobile menu or the eyebrow pill. */
export interface HeroLink {
  /** Visible text, sentence case. */
  readonly label: string
  /** `#id` scrolls to that section on this page; anything else navigates. */
  readonly href: string
}

/** A call-to-action button. */
export interface HeroAction extends HeroLink {
  /** `primary` is the filled button; `outline` the quieter one. Defaults to `primary`. */
  readonly variant?: 'primary' | 'outline'
}

/** The sticky header: logo, navigation and one optional action. */
export interface HeroHeaderProps {
  /** Navigation links, in order. */
  readonly navItems: ReadonlyArray<HeroLink>
  /** The one button on the right of the header and at the foot of the mobile menu. */
  readonly action?: HeroAction
}

/** The whole hero: header, headline, actions and companion. */
export interface HeroSectionProps extends HeroHeaderProps {
  /** Small linked pill above the headline. */
  readonly eyebrow?: HeroLink
  /** The page's only `h1`. */
  readonly title: ReactNode
  /** One paragraph under the headline. */
  readonly description: ReactNode
  /** Buttons under the paragraph, primary first. */
  readonly actions?: ReadonlyArray<HeroAction>
  /** What sits under the text, such as a terminal block; rendered as given. */
  readonly companion?: ReactNode
}

/** Props of the button-styled link the hero and header share. */
export interface HeroActionLinkProps {
  /** What the button says and where it goes. */
  readonly action: HeroAction
  /** Extra classes, e.g. to hide it below a breakpoint. */
  readonly className?: string
  /** Click handler; defaults to in-page smooth scrolling. */
  readonly onClick?: (event: MouseEvent<HTMLAnchorElement>) => void
  /** Button size; the default size when omitted. */
  readonly size?: 'sm' | 'lg'
}
