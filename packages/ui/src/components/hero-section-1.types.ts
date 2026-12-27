/**
 * Props for the landing hero and its sticky header. The app owns every link,
 * call-to-action and the companion beside the headline, so the shared hero
 * carries no product copy and no knowledge of which features are enabled.
 */
import type { MouseEvent, ReactNode } from 'react'

/** A link in the header or the mobile menu. */
export interface HeroLink {
  /** Visible text, sentence case. */
  readonly label: string
  /** `#id` scrolls to that section on this page; anything else navigates. */
  readonly href: string
}

/** A call-to-action button. */
export interface HeroAction extends HeroLink {
  /** `primary` is the filled button, `dark` the filled one in black, `outline` the quieter one. Defaults to `primary`. */
  readonly variant?: 'primary' | 'dark' | 'outline'
  /** Mark before the label. */
  readonly icon?: 'github'
}

/** The sticky header: logo, navigation and one optional action. */
export interface HeroHeaderProps {
  /** Navigation links, in order. */
  readonly navItems: ReadonlyArray<HeroLink>
  /** The one button on the right of the header and at the foot of the mobile menu. */
  readonly action?: HeroAction
  /** Controls before the action at every width, such as a theme switch; rendered as given. */
  readonly controls?: ReactNode
  /** Classes for the bar's content column, such as the page's own side padding. */
  readonly className?: string
}

/** The whole hero: header, headline, actions and companion. */
export interface HeroSectionProps extends Omit<HeroHeaderProps, 'className'> {
  /** The page's only `h1`. */
  readonly title: ReactNode
  /** One paragraph under the headline. */
  readonly description: ReactNode
  /** The command to run first, under the paragraph; rendered as given. */
  readonly command?: ReactNode
  /** Buttons under the command, primary first. */
  readonly actions?: ReadonlyArray<HeroAction>
  /** A control after the buttons, such as one that copies; rendered as given. */
  readonly secondaryAction?: ReactNode
  /** What sits beside the text from `lg` and under it below, such as a terminal block; rendered as given. */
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
