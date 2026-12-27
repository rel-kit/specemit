/**
 * `readGuideUrl` decodes `NEXT_PUBLIC_GUIDE_URL`: an absolute web URL passes
 * through trimmed, and every other value (unset, empty, relative, another
 * scheme) reads as `undefined` so the landing page hides guide links.
 */
import { afterEach, describe, expect, test } from 'bun:test'
import { guideUrlVariable, readGuideUrl } from './guide-link'

const saved = process.env.NEXT_PUBLIC_GUIDE_URL

afterEach(() => {
  if (saved === undefined) delete process.env.NEXT_PUBLIC_GUIDE_URL
  else process.env.NEXT_PUBLIC_GUIDE_URL = saved
})

describe('readGuideUrl', () => {
  test('keeps an absolute http(s) URL', () => {
    expect(
      readGuideUrl({ [guideUrlVariable]: ' https://guide.example.com/start ' }),
    ).toBe('https://guide.example.com/start')
    expect(readGuideUrl({ [guideUrlVariable]: 'http://localhost:4321' })).toBe(
      'http://localhost:4321',
    )
  })

  test.each([undefined, '', '   ', '/guide', 'guide.example.com', 'ftp://x.y'])(
    'hides the link for %p',
    (value) => {
      expect(readGuideUrl({ [guideUrlVariable]: value })).toBeUndefined()
    },
  )

  test('reads the process environment by default', () => {
    delete process.env.NEXT_PUBLIC_GUIDE_URL
    expect(readGuideUrl()).toBeUndefined()
    process.env.NEXT_PUBLIC_GUIDE_URL = 'https://guide.example.com'
    expect(readGuideUrl()).toBe('https://guide.example.com')
  })
})
