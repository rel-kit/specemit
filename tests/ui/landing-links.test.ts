/**
 * The landing page has no flag-dependent entry points: rendered with an empty
 * environment it links only to its own sections, the source repository and the
 * npm package (and the developer guide when `NEXT_PUBLIC_GUIDE_URL` is set), never to an upload area, a demo or a
 * removed hosted page.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  packageUrl,
  repositoryUrl,
} from '../../apps/docs/app/components/landing/landing-nav'
import HomePage from '../../apps/docs/app/page'

const guideUrl = 'https://guide.specemit.dev/'
const originalGuideUrl = process.env.NEXT_PUBLIC_GUIDE_URL

/**
 * Every anchor `href` in the rendered home page.
 * @returns The link targets in document order.
 */
const homeLinks = (): Array<string> =>
  [
    ...renderToStaticMarkup(createElement(HomePage)).matchAll(
      /<a\b[^>]*\shref="([^"]*)"/g,
    ),
  ].map((match) => match[1] ?? '')

afterEach(() => {
  if (originalGuideUrl === undefined) delete process.env.NEXT_PUBLIC_GUIDE_URL
  else process.env.NEXT_PUBLIC_GUIDE_URL = originalGuideUrl
})

describe('landing links', () => {
  test('without a guide URL links stay on the page or go to the package', () => {
    delete process.env.NEXT_PUBLIC_GUIDE_URL
    const links = homeLinks()
    expect(links.length).toBeGreaterThan(0)
    for (const href of links)
      if (href !== packageUrl && href !== repositoryUrl)
        expect(href).toMatch(/^(\/?#[a-z-]+|\/)$/)
  })

  test('every anchor link has a section to land on', () => {
    const html = renderToStaticMarkup(createElement(HomePage))
    for (const href of homeLinks().filter((link) => link.includes('#')))
      expect(html).toContain(`id="${href.split('#')[1]}"`)
  })

  test('with a guide URL the guide joins the external links', () => {
    process.env.NEXT_PUBLIC_GUIDE_URL = guideUrl
    const external = homeLinks().filter((href) => !/^(\/?#|\/$)/.test(href))
    expect(external.length).toBeGreaterThan(0)
    expect(new Set(external)).toEqual(
      new Set([guideUrl, repositoryUrl, packageUrl]),
    )
  })

  test('no upload, demo or hosted-page link remains', () => {
    delete process.env.NEXT_PUBLIC_GUIDE_URL
    for (const href of homeLinks())
      expect(href).not.toMatch(
        /upload|#upload-docs|\/docs|\/demos|\/projects|\/generated-docs|llms/,
      )
  })
})
