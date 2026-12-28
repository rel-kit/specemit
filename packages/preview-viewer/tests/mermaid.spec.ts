/**
 * Spec for the level the viewer draws Mermaid diagrams at. Mermaid needs a
 * browser, so the module is replaced and only what the viewer asks of it is
 * checked: labels cannot hold images or links, and diagrams cannot undo that.
 * Also covers the page's Content-Security-Policy, which stops the rest.
 */
import { expect, it, vi } from 'vitest'
import page from '../index.html?raw'
import { draw } from '../src/markdown/mermaid'

const { initialize, render } = vi.hoisted(() => ({
  initialize: vi.fn(),
  render: vi.fn(async () => ({ svg: '<svg/>' })),
}))
vi.mock('mermaid', () => ({ default: { initialize, render } }))
/** Imports CSS, which Node cannot load. */
vi.mock('fumadocs-ui/components/image-zoom', () => ({ ImageZoom: () => null }))

it('limits what a diagram may contain', async () => {
  await expect(draw('id', 'graph LR')).resolves.toBe(
    'data:image/svg+xml;charset=utf-8,%3Csvg%2F%3E',
  )
  expect(initialize).toHaveBeenCalledWith(
    expect.objectContaining({
      dompurifyConfig: {
        ALLOWED_TAGS: expect.not.arrayContaining(['img']),
        ALLOWED_ATTR: ['class'],
      },
      secure: expect.arrayContaining(['dompurifyConfig', 'securityLevel']),
      securityLevel: 'strict',
    }),
  )
})

it('closes line breaks, so the image is valid SVG', async () => {
  render.mockResolvedValueOnce({ svg: '<svg><p>a<br>b</p></svg>' })
  const src = await draw('id', 'graph LR')
  expect(decodeURIComponent(src)).toContain('<p>a<br/>b</p>')
})

it('keeps the browser from loading what a diagram names', () => {
  // Mermaid itself requests a diagram's remote images and style URLs.
  const policy = /content="(default-src [^"]+)"/.exec(page)?.[1] ?? ''
  expect(policy).toContain("default-src 'self'")
  expect(policy).toContain("img-src 'self' data:;")
  expect(policy).not.toMatch(/https?:|\*/)
})
