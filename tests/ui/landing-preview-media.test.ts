/**
 * The preview screenshots: every one has alternative text and a
 * file that exists, is named `<id>.png` and matches the declared size (so
 * regenerating it cannot shift the layout). The landing page's docs showcase
 * renders an operation page.
 */
import { readFile } from 'node:fs/promises'
import { describe, expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { previewShots } from '../../apps/docs/app/components/landing/preview-media'
import HomePage from '../../apps/docs/app/page'
import { workspacePath } from '../helpers/workspace-package'

/**
 * Width and height from a PNG's IHDR chunk.
 * @param path - Repository-relative path of the PNG.
 * @returns The intrinsic size in pixels.
 */
const pngSize = async (path: string) => {
  const bytes = await readFile(workspacePath(path))
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) }
}

describe('landing preview media', () => {
  test('every screenshot has alternative text and a size that matches the file', async () => {
    for (const shot of previewShots) {
      expect(shot.alt.length).toBeGreaterThan(40)
      expect(shot.src).toBe(`/cli-preview/${shot.id}.png`)
      expect(await pngSize(`apps/docs/public${shot.src}`)).toEqual({
        width: shot.width,
        height: shot.height,
      })
    }
  })

  test('the docs showcase shows an operation page', () => {
    const html = renderToStaticMarkup(createElement(HomePage))
    const showcase =
      html.match(/<section id="docs"[\s\S]*?<\/section>/)?.[0] ?? ''
    const shot = previewShots.find(({ id }) => id === 'operation')
    expect(showcase).toContain(`alt="${shot?.alt}"`)
    expect(showcase).toContain(`width="${shot?.width}"`)
    expect(showcase).toContain(`height="${shot?.height}"`)
    expect(showcase).toContain(`localhost:4400${shot?.route}`)
  })
})
