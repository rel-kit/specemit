/**
 * Proves the developer guide explains the whole Specemit CLI. The command tree
 * and the guide's pages are read for real; the guide passes only when every
 * command is shown being run and every option is explained on a page that
 * covers its command. Negative cases hand the same check doctored copies of the
 * pages (a command removed, an option removed) and a CLI that gained a command
 * the guide lacks, and expect failures, so the check cannot pass by accident.
 * A last case reads the guide's folders: navigation is task guides only, with
 * no reference section. Nothing on disk is changed.
 */
import * as BunServices from '@effect/platform-bun/BunServices'
import { beforeAll, describe, expect, test } from 'bun:test'
import * as Effect from 'effect/Effect'
import { guideDocsRoot, readGuidePages, readSurface } from './guide-coverage'
import { findGaps } from './guide-coverage.gaps'
import type { CliSurface, GuidePage } from './guide-coverage.types'

let surface: CliSurface
let pages: ReadonlyArray<GuidePage>

beforeAll(async () => {
  surface = await Effect.runPromise(readSurface())
  pages = await Effect.runPromise(
    readGuidePages().pipe(Effect.provide(BunServices.layer)),
  )
})

/**
 * Copy the pages with a pattern replaced in each, leaving the real files alone.
 * @param pattern - Text to remove.
 * @param replacement - Text to put in its place.
 * @returns The doctored pages.
 */
const without = (pattern: RegExp, replacement: string): Array<GuidePage> =>
  pages.map((page) => ({
    ...page,
    text: page.text.replace(pattern, replacement),
  }))

describe('guide coverage', () => {
  test('reads the real command tree', () => {
    const names = surface.commands.map((entry) => entry.path.join(' '))
    for (const name of [
      'init',
      'generate',
      'sdk',
      'docs',
      'scalar',
      'postman',
      'postman sync',
      'mcp',
      'mcp serve',
      'convert',
      'inspect',
      'schema',
      'preview',
    ])
      expect(names).toContain(name)
    expect(surface.sharedOptions).toContain('--json')
    expect(surface.sharedOptions).not.toContain('--wizard')
  })

  test('every command and option appears in the guide', () => {
    expect(findGaps(surface, pages)).toEqual([])
  })

  test('fails when a command is removed from the guide', () => {
    const gaps = findGaps(
      surface,
      without(/specemit postman sync/g, 'specemit postman-sync'),
    )
    expect(gaps.map((gap) => gap.subject)).toContain('specemit postman sync')
  })

  test('fails when an option is removed from the guide', () => {
    const gaps = findGaps(surface, without(/--delete-orphans/g, '--delete'))
    expect(gaps.map((gap) => gap.subject)).toContain(
      'specemit postman sync --delete-orphans',
    )
  })

  test('fails when a shared option is removed from the guide', () => {
    const gaps = findGaps(surface, without(/--log-level/g, '--log'))
    expect(gaps.map((gap) => gap.subject)).toContain('--log-level')
  })

  test('fails when the CLI gains a command the guide lacks', () => {
    const grown: CliSurface = {
      ...surface,
      commands: [
        ...surface.commands,
        { path: ['frobnicate'], children: [], options: ['--zap'] },
      ],
    }
    expect(findGaps(grown, pages).map((gap) => gap.subject)).toContain(
      'specemit frobnicate',
    )
  })
})

describe('guide navigation', () => {
  const taskGroups = ['get-started', 'generate', 'project']

  test('has task guides only and no reference section', () => {
    const folders = new Set(pages.map((page) => page.file.split('/')[0] ?? ''))
    for (const entry of folders)
      expect(['index.mdx', ...taskGroups]).toContain(entry)
    for (const page of pages) {
      expect(page.file).not.toMatch(/reference|commands?\b|cli\b/i)
      expect(page.text).not.toMatch(/^title:\s*(?:command )?reference/im)
    }
  })

  test('reads its pages from the guide workspace', () => {
    expect(guideDocsRoot.endsWith('apps/guide/docs')).toBe(true)
    expect(pages.length).toBeGreaterThanOrEqual(13)
  })
})
