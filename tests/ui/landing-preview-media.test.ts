/**
 * The output-preview media on the landing page: every screenshot has
 * alternative text, a light and a dark capture whose files exist, are named
 * `<id>-<theme>.png` and match the declared size (so regenerating them cannot
 * shift the layout), the section renders both with the theme classes that show
 * one at a time, and the video slot, given a video, never autoplays, starts
 * muted, loads nothing up front and reserves its frame. The shipped
 * `previewVideo`, when set, points at files that exist with the declared size.
 */
import { readFile } from 'node:fs/promises'
import { describe, expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  previewShots,
  previewVideo,
} from '../../apps/docs/app/components/landing/preview-media'
import { PreviewVideoSlot } from '../../apps/docs/app/components/landing/preview-section'
import HomePage from '../../apps/docs/app/page'
import { workspacePath } from '../helpers/workspace-package'

/** The home page as the default deployment renders it. */
const homeHtml = () => renderToStaticMarkup(createElement(HomePage))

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
  test('every screenshot has alternative text and a size that matches both captures', async () => {
    const html = homeHtml()
    for (const shot of previewShots) {
      expect(shot.alt.length).toBeGreaterThan(40)
      expect(shot.src).toEqual({
        light: `/cli-preview/${shot.id}-light.png`,
        dark: `/cli-preview/${shot.id}-dark.png`,
      })
      for (const src of Object.values(shot.src))
        expect(await pngSize(`apps/docs/public${src}`)).toEqual({
          width: shot.width,
          height: shot.height,
        })
      expect(html).toContain(`>${shot.label}</button>`)
    }
  })

  test('the first view renders both captures, one per page theme', () => {
    const html = homeHtml()
    const first = previewShots[0]
    const image = (theme: 'light' | 'dark') =>
      new RegExp(
        `<img alt="${first?.alt}"[^>]*width="${first?.width}" height="${first?.height}"[^>]*class="${
          theme === 'light'
            ? 'block h-auto w-full dark:hidden'
            : 'hidden h-auto w-full dark:block'
        }"[^>]*src="[^"]*${first?.id}-${theme}\\.png`,
      )
    expect(html).toMatch(image('light'))
    expect(html).toMatch(image('dark'))
  })

  test('the walkthrough video, when shipped, has its files and a text description', async () => {
    if (!previewVideo) return
    expect(previewVideo.title.length).toBeGreaterThan(10)
    expect(previewVideo.description.length).toBeGreaterThan(40)
    expect(
      (await readFile(workspacePath(`apps/docs/public${previewVideo.src}`)))
        .length,
    ).toBeGreaterThan(10_000)
    expect(await pngSize(`apps/docs/public${previewVideo.poster}`)).toEqual({
      width: previewVideo.width,
      height: previewVideo.height,
    })
  })

  test('the video slot never autoplays, starts muted and reserves its size', () => {
    const html = renderToStaticMarkup(
      createElement(PreviewVideoSlot, {
        video: {
          src: '/cli-preview/walkthrough.mp4',
          poster: '/cli-preview/walkthrough-poster.png',
          width: 1600,
          height: 1000,
          title: 'Specemit walkthrough',
          description: 'Generating and previewing the Petstore outputs.',
        },
      }),
    )
    expect(html).not.toMatch(/autoplay/i)
    for (const attribute of [
      'controls=""',
      'muted=""',
      'playsInline=""',
      'preload="none"',
      'poster="/cli-preview/walkthrough-poster.png"',
      'width="1600"',
      'height="1000"',
      'aria-label="Specemit walkthrough"',
    ])
      expect(html).toContain(attribute)
  })
})
