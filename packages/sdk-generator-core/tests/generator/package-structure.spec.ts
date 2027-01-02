/**
 * Spec for the SDK as a workspace package (monorepo-layout, "SDK package
 * structure" and "SDK package is used from source"): where each file goes, what
 * `package.json` holds, and that every relative import and Markdown link
 * resolves for both grouping modes, with and without the reference pages.
 * `package-structure-app.spec.ts` compiles an app against the package.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { rendering } from './generated-names-harness'
import {
  brokenLinks,
  entryImports,
  generateFiles,
  generatePetstore,
  manifestOf,
  unresolvedImports,
} from './package-structure-harness'

it.effect('puts source, package files and Markdown in their folders', () =>
  Effect.gen(function* () {
    const flat = yield* generatePetstore({ includeTests: true })
    const files = yield* generatePetstore({
      includeTests: true,
      package: { name: '@acme/petstore', structure: {} },
    })
    const paths = [...files.keys()]
    expect(
      paths.filter((path) => !/^(src|references\/sdk)\//.test(path)),
    ).toEqual(['package.json', 'README.md', 'tsconfig.json'])
    expect(paths).toContain('references/sdk/reference/index.mdx')
    for (const [path, content] of flat)
      if (path.endsWith('.ts')) expect(files.get(`src/${path}`)).toBe(content)
  }).pipe(Effect.provide(rendering)),
)

it.effect('writes package.json for use from source', () =>
  Effect.gen(function* () {
    const files = yield* generatePetstore({
      package: {
        name: '@acme/petstore',
        structure: {
          typeCheckScript: 'check-types',
          typescriptVersion: 'catalog:',
        },
      },
    })
    expect(manifestOf(files)).toEqual({
      name: '@acme/petstore',
      version: '0.0.0',
      private: true,
      type: 'module',
      scripts: { 'check-types': 'tsc --noEmit' },
      main: './src/index.ts',
      module: './src/index.ts',
      types: './src/index.ts',
      files: ['src/'],
      exports: {
        '.': {
          types: './src/index.ts',
          import: './src/index.ts',
          default: './src/index.ts',
        },
        './client': {
          types: './src/client.ts',
          import: './src/client.ts',
          default: './src/client.ts',
        },
        './core/*': {
          types: './src/core/*.ts',
          import: './src/core/*.ts',
          default: './src/core/*.ts',
        },
        './resources/*': {
          types: './src/resources/*.ts',
          import: './src/resources/*.ts',
          default: './src/resources/*.ts',
        },
      },
      dependencies: { zod: '4.4.3' },
      devDependencies: { typescript: 'catalog:' },
      sideEffects: false,
    })
  }).pipe(Effect.provide(rendering)),
)

it.effect('has no type-check script when the repository has none', () =>
  Effect.gen(function* () {
    const files = yield* generatePetstore({
      package: { name: '@acme/petstore', structure: {} },
    })
    expect(manifestOf(files)).not.toHaveProperty('scripts')
    expect(manifestOf(files)).toMatchObject({
      devDependencies: { typescript: '5.5.3' },
    })
  }).pipe(Effect.provide(rendering)),
)

it.effect('exports JavaScript with its generated types', () =>
  Effect.gen(function* () {
    const files = yield* generatePetstore({
      outputLanguage: 'javascript',
      package: { name: '@acme/petstore', structure: {} },
    })
    const entry = {
      types: './src/index.d.ts',
      import: './src/index.js',
      default: './src/index.js',
    }
    expect(manifestOf(files)).toMatchObject({ exports: { '.': entry } })
    expect(files.has('src/index.js')).toBe(true)
    expect(files.has('src/index.d.ts')).toBe(true)
    expect(unresolvedImports(files)).toEqual([])
  }).pipe(Effect.provide(rendering)),
)

it.effect.each([
  ['path', true],
  ['path', false],
  ['tag', true],
  ['tag', false],
] as const)(
  'resolves imports and links with %s grouping and reference pages %s',
  ([grouping, referencePages]) =>
    Effect.gen(function* () {
      const files = yield* generatePetstore({
        grouping,
        includeTests: true,
        package: { name: '@acme/petstore', structure: { referencePages } },
      })
      const reference = [...files.keys()].filter((path) =>
        path.startsWith('references/sdk/reference/'),
      )
      expect(reference.length > 0).toBe(referencePages)
      expect(unresolvedImports(files)).toEqual([])
      expect(brokenLinks(files)).toEqual([])
      expect(entryImports(files)).toEqual(['@acme/petstore'])
    }).pipe(Effect.provide(rendering)),
)

it.effect.each(['path', 'tag'] as const)(
  'links a group whose class and page names differ, with %s grouping',
  (grouping) =>
    Effect.gen(function* () {
      const files = yield* generateFiles('tags-unlike-class-names.json', {
        grouping,
        package: { name: '@acme/logs', structure: {} },
      })
      const overview = files.get('references/sdk/overview.md')
      expect(overview).toContain('[Logs1](logs-1.md)')
      expect(overview).toContain('[Fa](2-fa.md)')
      expect(brokenLinks(files)).toEqual([])
    }).pipe(Effect.provide(rendering)),
)
