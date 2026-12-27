/**
 * The website builds to a static export that Cloudflare Pages can serve as
 * plain files: `apps/docs/out` holds the landing page and its not-found page,
 * no server output (route handlers, API, RPC or MCP endpoints, Pages
 * functions or a worker script), and no page links to a removed hosted path.
 *
 * The suite runs `next build` once, with an empty `NEXT_PUBLIC_GUIDE_URL`, so
 * it checks the export the repository builds today rather than a stale `out/`.
 */
import { beforeAll, describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { readdir, readFile } from 'node:fs/promises'
import { relative } from 'node:path'

import {
  siteDescription,
  siteHeadline,
  siteTitle,
} from '../../apps/docs/app/site-copy'
import { workspacePath } from '../helpers/workspace-package'

const application = workspacePath('apps/docs')
const output = workspacePath('apps/docs/out')

/** Paths that only existed for the removed hosted flow, viewer and docs pages. */
const removedPath =
  /(^|\/)(api|rpc|mcp|sdk|scalar|docs|demos|projects|artifacts|operator|format-schema|generated-docs|upload-demo)(\/|$)|llms|#upload-docs/

/**
 * Every file under a directory, relative to it.
 * @param root - Directory to walk.
 * @returns Relative file paths, sorted.
 */
const listFiles = async (root: string): Promise<Array<string>> =>
  (await readdir(root, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => relative(root, `${entry.parentPath}/${entry.name}`))
    .sort()

/**
 * Every anchor `href` in an exported HTML page.
 * @param page - Page path relative to the export root.
 * @returns The link targets in document order.
 */
const anchorLinks = async (page: string): Promise<Array<string>> =>
  [
    ...(await readFile(`${output}/${page}`, 'utf8')).matchAll(
      /<a\b[^>]*\shref="([^"]*)"/g,
    ),
  ].map((match) => match[1] ?? '')

/**
 * The `content` of a meta tag in the exported home page.
 * @param html - The page.
 * @param name - The tag's `name` or `property`.
 * @returns The decoded content, or undefined when the tag is missing.
 */
const metaContent = (html: string, name: string): string | undefined =>
  html
    .match(
      new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`),
    )?.[1]
    ?.replaceAll('&amp;', '&')

beforeAll(async () => {
  const build = Bun.spawn(['bun', 'run', 'build'], {
    cwd: application,
    env: { ...process.env, NEXT_PUBLIC_GUIDE_URL: '' },
    stderr: 'pipe',
    stdout: 'pipe',
  })
  const [exitCode, stderr] = await Promise.all([
    build.exited,
    new Response(build.stderr).text(),
  ])
  if (exitCode !== 0) throw new Error(`next build failed:\n${stderr}`)
}, 300_000)

describe('landing static export', () => {
  test('writes the landing page and the not-found page', () => {
    expect(existsSync(`${output}/index.html`)).toBe(true)
    expect(existsSync(`${output}/404.html`)).toBe(true)
  })

  test('contains no server output', async () => {
    const files = await listFiles(output)
    expect(files.length).toBeGreaterThan(0)
    for (const file of files) {
      expect(file).not.toMatch(/^(server|functions)\//)
      expect(file).not.toMatch(/^_worker\.js|^_routes\.json$/)
      expect(file).not.toMatch(removedPath)
    }
    expect(existsSync(`${application}/.next/server/app/api`)).toBe(false)
  })

  test('links to no removed hosted page', async () => {
    for (const page of ['index.html', '404.html']) {
      const links = await anchorLinks(page)
      expect(links.length).toBeGreaterThan(0)
      for (const href of links) expect(href).not.toMatch(removedPath)
    }
  })

  test('search results and link previews repeat the hero', async () => {
    const html = await readFile(`${output}/index.html`, 'utf8')
    expect(siteTitle).toStartWith(siteHeadline)
    expect(html).toMatch(new RegExp(`<h1[^>]*>${siteHeadline}`))
    for (const name of ['og:title', 'twitter:title'])
      expect(metaContent(html, name)).toBe(siteTitle)
    for (const name of ['description', 'og:description', 'twitter:description'])
      expect(metaContent(html, name)).toBe(siteDescription)
    for (const name of ['og:image', 'twitter:image']) {
      expect(metaContent(html, name)).toContain('/opengraph-image.png')
      expect(metaContent(html, `${name}:alt`)).toContain(siteHeadline)
    }
  })
})
