/**
 * The landing page, CLI first: header, hero with the start command, quick
 * start, agents, outputs, a docs screenshot, every command, FAQ and footer,
 * inside the bordered shell with a white band between sections. The sections
 * are adapted from OpenDesigns hub blocks; each folder holds its block's
 * license. The page reads the guide address once and passes it in.
 */
import { HeroHeader } from '@specemit/ui/hero-section-1'
import { Agents } from './agents'
import { Bento } from './bento/bento'
import { Commands } from './commands'
import { DocsShowcase } from './docs-showcase/docs-showcase'
import { Faq } from './faq/faq'
import { Footer } from './footer/footer'
import { headerEdge } from './gutter'
import { Hero } from './hero/hero'
import { landingNavigation } from './landing-nav'
import { LandingShell, SectionBand } from './landing-shell'
import { MotionControl } from './motion/motion-control'
import { QuickStart } from './quick-start/quick-start'
import { ThemeSwitch } from './theme-switch/theme-switch'

type ProductionLandingProps = {
  /** Absolute developer-guide URL from `readGuideUrl()`; guide links are hidden without it. */
  guideUrl?: string | undefined
}

export const ProductionLanding = ({ guideUrl }: ProductionLandingProps) => (
  <MotionControl>
    <LandingShell footer={<Footer guideUrl={guideUrl} />}>
      <HeroHeader
        {...landingNavigation(guideUrl)}
        className={headerEdge}
        controls={<ThemeSwitch />}
      />
      <Hero />
      <SectionBand />
      <QuickStart />
      <SectionBand />
      <Agents />
      <SectionBand />
      <Bento />
      <SectionBand />
      <DocsShowcase />
      <SectionBand />
      <Commands />
      <SectionBand />
      <Faq />
    </LandingShell>
  </MotionControl>
)
