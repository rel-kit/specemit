import type { Metadata } from 'next'

import { SpecemitMark } from './components/specemit-mark'
import { LandingFooter } from './components/landing/landing-footer'
import { LandingShell } from './components/landing/landing-shell'
import { SectionMarker } from './components/landing/section-marker'
import { readGuideUrl } from './guide-link'

export const metadata: Metadata = { title: 'Page not found' }

const homeLinkClass =
  'inline-flex min-h-11 w-fit items-center rounded-sm bg-foreground px-4 text-sm font-medium text-background transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'

/**
 * The not-found page, exported as `404.html` for Cloudflare Pages. It keeps
 * the landing shell and footer and sends visitors back to `/`; former hosted
 * paths (projects, viewer, docs, API) all land here.
 */
export default function NotFound() {
  return (
    <LandingShell
      footer={<LandingFooter guideUrl={readGuideUrl()} />}
      header={<div aria-hidden className="hidden" />}
    >
      <section className="grid gap-6 bg-background px-5 py-16 md:px-8 md:py-24">
        <SectionMarker>404</SectionMarker>
        <a
          className="flex w-fit items-center gap-3 rounded-sm text-sm font-semibold text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          href="/"
        >
          <SpecemitMark className="h-10 w-14" />
          <span>Specemit</span>
        </a>
        <h1 className="max-w-2xl text-balance text-3xl font-semibold tracking-tight md:text-4xl">
          This page does not exist
        </h1>
        <p className="max-w-xl text-base leading-7 text-muted-foreground">
          Specemit is a command-line tool, so there are no hosted projects or
          documentation pages here. Run it on your machine to generate an SDK,
          docs and an MCP server from your OpenAPI spec.
        </p>
        <a className={homeLinkClass} href="/">
          Go to the home page
        </a>
      </section>
    </LandingShell>
  )
}
