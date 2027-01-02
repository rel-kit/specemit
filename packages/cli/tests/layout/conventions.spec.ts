/**
 * Spec for what the packages copy from the repository: the type-check script
 * and TypeScript version, and a Prettier configuration that its own check
 * accepts; and for reference pages that exist once when `docs` is generated.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as prettier from 'prettier'
import { snapshot } from '../support/harness'
import {
  configure,
  generated,
  generatedWith,
  layoutConfig,
  mcpFolder,
  monorepo,
  sdkFolder,
  specemit,
} from '../support/monorepo'

vi.setConfig({ testTimeout: 180_000 })

/** An app with a type-check script and a repository that uses Prettier. */
const files = {
  '.prettierrc': '{ "semi": false, "tabWidth": 4 }',
  'apps/web/package.json': {
    name: 'web',
    scripts: { 'check-types': 'tsc --noEmit' },
    devDependencies: { typescript: '5.6.2' },
  },
}

it.effect('both packages follow the repository', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({ files })
    yield* generated(cwd, 'sdk', 'mcp', 'docs')
    for (const folder of [sdkFolder, mcpFolder]) {
      const written = yield* snapshot(`${cwd}/${folder}`)
      const manifest = JSON.parse(written['package.json'] ?? '{}')
      expect(manifest.scripts['check-types']).toContain('tsc')
      expect(manifest.devDependencies.typescript).toBe('5.6.2')
      const options = JSON.parse(written['.prettierrc'] ?? '{}')
      const checked = Object.entries(written).filter(([file]) =>
        /\.(ts|md)$/.test(file),
      )
      expect(checked.length).toBeGreaterThan(5)
      const failed: string[] = []
      for (const [file, source] of checked) {
        const settings = { ...options, filepath: file }
        if (!(yield* Effect.promise(() => prettier.check(source, settings))))
          failed.push(file)
      }
      expect(failed).toEqual([])
    }
  }),
)

it.effect('without conventions the packages have neither', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk', 'mcp')
    for (const folder of [sdkFolder, mcpFolder]) {
      const written = yield* snapshot(`${cwd}/${folder}`)
      expect(written).not.toHaveProperty('.prettierrc')
      expect(written['package.json']).not.toContain('tsc')
    }
  }),
)

it.effect.each([
  ['--no-format', ['--no-format'], {}],
  ['format: false', [], { format: false }],
] as const)('%s writes no Prettier configuration', ([, flags, config]) =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({ files, config })
    yield* generatedWith(cwd, flags, 'sdk', 'mcp')
    for (const folder of [sdkFolder, mcpFolder])
      expect(yield* snapshot(`${cwd}/${folder}`)).not.toHaveProperty(
        '.prettierrc',
      )
  }),
)

it.effect('an SDK without Prettier formatting gets no configuration', () =>
  Effect.gen(function* () {
    const sdk = { packageName: '@acme/petstore', format: 'none' }
    const cwd = yield* monorepo({ files, config: { sdk } })
    yield* generated(cwd, 'sdk', 'mcp')
    expect(yield* snapshot(`${cwd}/${sdkFolder}`)).not.toHaveProperty(
      '.prettierrc',
    )
    expect(yield* snapshot(`${cwd}/${mcpFolder}`)).toHaveProperty('.prettierrc')
  }),
)

/**
 * List the SDK's own reference pages.
 * @param cwd - Repository root.
 * @returns Paths below `references/sdk/reference/`.
 */
const referencePages = (cwd: string) =>
  Effect.map(
    snapshot(`${cwd}/${sdkFolder}/references/sdk/reference`),
    (found) => Object.keys(found),
  )

it.effect(
  'reference pages are in the SDK only when docs are not generated',
  () =>
    Effect.gen(function* () {
      const cwd = yield* monorepo()
      yield* generated(cwd, 'sdk')
      expect((yield* referencePages(cwd)).length).toBeGreaterThan(0)
      yield* generated(cwd, 'sdk', 'docs')
      expect(yield* referencePages(cwd)).toEqual([])
      // The manifest lists docs now, so the SDK alone stays without them.
      expect((yield* specemit(cwd, ['sdk'])).code).toBe(0)
      expect(yield* referencePages(cwd)).toEqual([])
    }),
)

it.effect('docs in the configuration leave the pages out too', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    const flags = yield* configure(cwd, {
      ...layoutConfig,
      targets: ['sdk', 'docs'],
    })
    expect((yield* specemit(cwd, ['sdk', ...flags])).code).toBe(0)
    expect(yield* referencePages(cwd)).toEqual([])
  }),
)
