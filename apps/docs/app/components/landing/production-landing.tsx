/**
 * The landing page, CLI first: the hero with the terminal companion, the
 * facts strip, then the five numbered sections (outputs, workflow, preview,
 * comparison, FAQ) and the footer, inside the narrow bordered shell. The page
 * reads the guide address once and passes it in.
 */
import type { ReactNode } from 'react'

import { HeroSection } from '@specemit/ui/hero-section-1'
import { ComparisonSection } from './comparison'
import { FactsStrip } from './facts-strip'
import { FaqSection } from './faq'
import { LandingFooter } from './landing-footer'
import { landingNavigation } from './landing-nav'
import { LandingShell } from './landing-shell'
import { OutputsSection } from './outputs-section'
import { PreviewSection } from './preview-section'
import { TerminalSession } from './terminal-session'
import { WorkflowSection } from './workflow-section'

type ProductionLandingProps = {
  children?: ReactNode
  /** Absolute developer-guide URL from `readGuideUrl()`; guide links are hidden without it. */
  guideUrl?: string | undefined
}

export const ProductionLanding = ({
  children,
  guideUrl,
}: ProductionLandingProps) => (
  <LandingShell
    footer={<LandingFooter guideUrl={guideUrl} />}
    header={<div aria-hidden className="hidden" />}
  >
    <HeroSection
      {...landingNavigation(guideUrl)}
      title="Generate SDKs, docs and MCP servers from your OpenAPI spec"
      description="Specemit is a command-line tool. It reads an OpenAPI, Swagger or Postman file and writes a TypeScript SDK, Blume docs, a Scalar reference, a Postman collection and an MCP server to one folder in your repository, on your machine or in CI."
      companion={<TerminalSession />}
    />
    <FactsStrip />
    <OutputsSection />
    <WorkflowSection />
    <PreviewSection />
    {children}
    <ComparisonSection />
    <FaqSection />
  </LandingShell>
)
