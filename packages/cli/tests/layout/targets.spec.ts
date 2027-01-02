/**
 * Spec for where the monorepo layout puts each target and what it changes in
 * them: the SDK at the package's root, the other targets under `references/`,
 * imports by package name, working links, no second `package.json` for Scalar,
 * a manifest per package, and `--json` output that only gains `packages`.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { createHash } from 'node:crypto'
import { posix } from 'node:path'
import { snapshot } from '../support/harness'
import {
  generated,
  mcpFolder,
  monorepo,
  sdkFolder,
  specemit,
} from '../support/monorepo'

vi.setConfig({ testTimeout: 180_000 })

/**
 * Collect relative Markdown links that lead to no file.
 * @param files - Snapshot of a package.
 * @returns `page -> target` for every broken link.
 */
const brokenLinks = (files: Readonly<Record<string, string>>): string[] =>
  Object.entries(files)
    .filter(([file]) => file.endsWith('.md'))
    .flatMap(([file, text]) =>
      [...text.matchAll(/\]\((?!https?:|#|mailto:)([^)#\s]+)/g)].flatMap(
        ([, target = '']) => {
          const path = posix.join(posix.dirname(file), decodeURI(target))
          const found = Object.keys(files).some(
            (other) => other === path || other.startsWith(`${path}/`),
          )
          return found ? [] : [`${file} -> ${target}`]
        },
      ),
    )

/**
 * Check a package's manifest against its files.
 * @param files - Snapshot of a package.
 * @returns Listed paths whose hash differs from the file on disk.
 */
const mismatched = (files: Readonly<Record<string, string>>): string[] => {
  const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
  const targets: Record<string, { files: { path: string; sha256: string }[] }> =
    manifest.targets
  return Object.values(targets).flatMap((target) =>
    target.files.flatMap(({ path, sha256 }) =>
      createHash('sha256')
        .update(files[path] ?? '')
        .digest('hex') === sha256
        ? []
        : [path],
    ),
  )
}

it.effect('every target goes to its package, with a manifest in each', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    const targets = ['sdk', 'docs', 'scalar', 'postman', 'openapi', 'mcp']
    const result = yield* generated(cwd, ...targets)
    expect(result).toMatchObject({
      outDir: sdkFolder,
      manifest: `${sdkFolder}/specemit.manifest.json`,
      packages: [
        {
          folder: sdkFolder,
          manifest: `${sdkFolder}/specemit.manifest.json`,
        },
        {
          folder: mcpFolder,
          manifest: `${mcpFolder}/specemit.manifest.json`,
        },
      ],
    })
    const sdk = yield* snapshot(`${cwd}/${sdkFolder}`)
    expect(Object.keys(sdk)).toEqual(
      expect.arrayContaining([
        'package.json',
        'src/index.ts',
        'references/docs/reference/index.mdx',
        'references/openapi/openapi.json',
        'references/scalar/index.html',
      ]),
    )
    const folders = Object.keys(sdk).map((file) => file.split('/')[0])
    expect([...new Set(folders)].sort()).toEqual([
      'README.md',
      'package.json',
      'references',
      'specemit.manifest.json',
      'src',
      'tsconfig.json',
    ])
    expect(sdk).not.toHaveProperty('references/scalar/package.json')
    const manifest = JSON.parse(sdk['specemit.manifest.json'] ?? '{}')
    expect(manifest.layout).toBe('monorepo')
    expect(Object.keys(manifest.targets)).not.toContain('mcp')
    expect(
      manifest.targets.sdk.files.map((file: { path: string }) => file.path),
    ).toContain('src/index.ts')
    expect(mismatched(sdk)).toEqual([])
  }),
)

it.effect('the MCP package has a manifest of its own', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk', 'mcp')
    const mcp = yield* snapshot(`${cwd}/${mcpFolder}`)
    expect(
      Object.keys(JSON.parse(mcp['specemit.manifest.json'] ?? '{}').targets),
    ).toEqual(['mcp'])
    expect(mismatched(mcp)).toEqual([])
  }),
)

it.effect('nothing is written outside the two packages', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk', 'openapi', 'mcp')
    const all = Object.keys(yield* snapshot(cwd))
    expect(
      all.filter(
        (file) =>
          !file.startsWith(`${sdkFolder}/`) &&
          !file.startsWith(`${mcpFolder}/`),
      ),
    ).toEqual(['apps/web/package.json', 'package.json', 'specemit.config.json'])
  }),
)

it.effect('pages link to each other and import the package by name', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk', 'docs')
    const files = yield* snapshot(`${cwd}/${sdkFolder}`)
    expect(brokenLinks(files)).toEqual([])
    const pages = Object.entries(files).filter(([file]) => /\.mdx?$/.test(file))
    const imports = pages.flatMap(([, text]) =>
      [...text.matchAll(/^import .* from ['"]([^'"]+)['"]/gm)].map(
        ([, source]) => source,
      ),
    )
    expect(imports.length).toBeGreaterThan(0)
    expect(imports.filter((source) => /index|^\./.test(source ?? ''))).toEqual(
      [],
    )
    expect(files['README.md']).toContain("from '@acme/petstore'")
    const docs = pages.filter(([file]) => file.startsWith('references/docs/'))
    expect(
      docs.some(([, text]) => text.includes("from '@acme/petstore'")),
    ).toBe(true)
  }),
)

it.effect.each([
  ['docs', 'references/docs/'],
  ['scalar', 'references/scalar/'],
  ['postman', 'references/postman/'],
  ['convert', 'references/openapi/'],
  ['sdk', 'src/'],
] as const)('specemit %s writes to %s', ([command, folder]) =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    const run = yield* specemit(cwd, [command])
    expect(run.code).toBe(0)
    const files = Object.keys(yield* snapshot(`${cwd}/${sdkFolder}`))
    expect(files.some((file) => file.startsWith(folder))).toBe(true)
  }),
)

it.effect('a JavaScript SDK exports its JavaScript source with types', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({
      config: {
        sdk: { packageName: '@acme/petstore', language: 'javascript' },
      },
    })
    yield* generated(cwd, 'sdk')
    const files = yield* snapshot(`${cwd}/${sdkFolder}`)
    expect(
      JSON.parse(files['package.json'] ?? '{}').exports['.'],
    ).toMatchObject({ types: './src/index.d.ts', default: './src/index.js' })
    expect(files).toHaveProperty('src/index.js')
    expect(files).toHaveProperty('src/index.d.ts')
  }),
)
