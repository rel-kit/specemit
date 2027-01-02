/**
 * Spec for the conventions `Workspace.inspect` reports for the generated
 * packages: the folder that holds packages, the type-check script name, the
 * TypeScript version and Prettier (design decisions 5 and 15).
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { inspectSome, repository } from '../support/workspace'
import type { RepositoryFiles } from '../support/workspace.types'

/** Members used where only the folders matter. */
const folders: RepositoryFiles = {
  'apps/a/package.json': { name: 'a' },
  'apps/b/package.json': { name: 'b' },
  'apps/c/package.json': { name: 'c' },
  'libs/d/package.json': { name: 'd' },
  'libs/e/package.json': { name: 'e' },
  'tools/f/package.json': { name: 'f' },
}

/** Workspace patterns with the folder the new packages must go to. */
const parents: ReadonlyArray<readonly [ReadonlyArray<string>, string]> = [
  [['libs/*', 'packages/*'], 'packages'],
  [['apps/*', 'tools/*', 'libs/*'], 'libs'],
  [['./libs/*'], 'libs'],
  [['apps/*', '../shared/*'], 'packages'],
  [['apps/*'], 'packages'],
  [['apps/a', 'libs/d'], 'packages'],
]

for (const [workspaces, expected] of parents)
  it.effect(
    `puts packages under ${expected} for ${workspaces.join(', ')}`,
    () =>
      Effect.gen(function* () {
        const root = yield* repository({
          ...folders,
          'package.json': { workspaces },
        })
        const { conventions } = yield* inspectSome(root)
        expect(conventions.packagesFolder).toBe(expected)
      }),
  )

it.effect('follows the script name and version most members use', () =>
  Effect.gen(function* () {
    const root = yield* repository({
      'package.json': { workspaces: ['packages/*'] },
      'packages/a/package.json': {
        name: 'a',
        scripts: {
          build: 'tsc -p tsconfig.build.json',
          dev: 'tsc --watch',
          typecheck: 'tsc --noEmit',
        },
        devDependencies: { typescript: '5.5.3' },
      },
      'packages/b/package.json': {
        name: 'b',
        scripts: { 'check-types': 'next typegen && tsc --noEmit' },
        devDependencies: { typescript: '5.9.2' },
      },
      'packages/c/package.json': {
        name: 'c',
        scripts: { 'check-types': 'tsc', test: 'echo tscx' },
        dependencies: { typescript: '5.9.2' },
      },
    })
    const { conventions } = yield* inspectSome(root)
    expect(conventions.typeCheckScript).toEqual(Option.some('check-types'))
    expect(conventions.typescriptVersion).toEqual(Option.some('5.9.2'))
  }),
)

/** Scripts of a repository's only member, with the type-check script they give. */
const scriptCases: ReadonlyArray<
  readonly [Readonly<Record<string, string>>, Option.Option<string>]
> = [
  [
    { build: 'tsc -b', clean: 'tsc -b --clean', typecheck: 'tsc --noEmit' },
    Option.some('typecheck'),
  ],
  [
    { test: 'tsc --noEmit && vitest run', typecheck: 'tsc --noEmit' },
    Option.some('typecheck'),
  ],
  [{ verify: 'tsc --noEmit' }, Option.some('verify')],
  [{ compile: 'tsc -p .' }, Option.none()],
  [{ bundle: 'tsc -p .' }, Option.none()],
  [{ types: 'tsc --emitDeclarationOnly' }, Option.none()],
]

for (const [scripts, expected] of scriptCases)
  it.effect(`reads ${JSON.stringify(scripts)}`, () =>
    Effect.gen(function* () {
      const root = yield* repository({
        'package.json': { workspaces: ['packages/*'] },
        'packages/a/package.json': { name: 'a', scripts },
      })
      const { conventions } = yield* inspectSome(root)
      expect(conventions.typeCheckScript).toEqual(expected)
    }),
  )

it.effect('copies a catalog version as written', () =>
  Effect.gen(function* () {
    const root = yield* repository({
      'package.json': { name: 'acme' },
      'pnpm-workspace.yaml':
        'packages:\n  - packages/*\ncatalog:\n  typescript: 5.9.2\n',
      'packages/a/package.json': {
        name: 'a',
        devDependencies: { typescript: 'catalog:' },
      },
    })
    const { conventions } = yield* inspectSome(root)
    expect(conventions.typescriptVersion).toEqual(Option.some('catalog:'))
  }),
)

it.effect('reports nothing for a repository without conventions', () =>
  Effect.gen(function* () {
    const root = yield* repository({
      'package.json': { workspaces: ['packages/*'] },
      'packages/a/package.json': { name: 'a', scripts: { build: 'tsc' } },
    })
    expect((yield* inspectSome(root)).conventions).toEqual({
      packagesFolder: 'packages',
      typeCheckScript: Option.none(),
      typescriptVersion: Option.none(),
      usesPrettier: false,
    })
  }),
)

/** Ways a repository shows that it uses Prettier. */
const prettierSigns: ReadonlyArray<readonly [string, RepositoryFiles]> = [
  [
    'a root dependency',
    { 'package.json': { devDependencies: { prettier: '3' } } },
  ],
  ['a prettier key', { 'package.json': { prettier: { semi: false } } }],
  ['.prettierrc', { '.prettierrc': '{}' }],
  ['prettier.config.mjs', { 'prettier.config.mjs': 'export default {}' }],
]

for (const [title, files] of prettierSigns)
  it.effect(`recognizes Prettier by ${title}`, () =>
    Effect.gen(function* () {
      const manifest = files['package.json']
      const root = yield* repository({
        'packages/a/package.json': { name: 'a' },
        ...files,
        'package.json': {
          ...(typeof manifest === 'object' ? manifest : {}),
          workspaces: ['packages/*'],
        },
      })
      expect((yield* inspectSome(root)).conventions.usesPrettier).toBe(true)
    }),
  )
