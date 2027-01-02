/**
 * Spec for `Workspace.inspect`: which repositories count as a monorepo, which
 * packages belong to them, and the repositories that must be left alone
 * (monorepo-setup, "Monorepo detection").
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Option from 'effect/Option'
import { inspect, inspectSome, repository } from '../support/workspace'
import type { RepositoryFiles } from '../support/workspace.types'

/** One member package, shared by most repositories below. */
const docs = { 'apps/docs/package.json': { name: 'docs' } }

/** Lockfiles of repositories that also hold a `pnpm-workspace.yaml`. */
const leftovers = [
  ['bun', 'bun.lock'],
  ['npm', 'package-lock.json'],
] as const

for (const [name, lockfile] of leftovers)
  it.effect(`ignores a leftover pnpm-workspace.yaml with ${name}`, () =>
    Effect.gen(function* () {
      const root = yield* repository({
        ...docs,
        'libs/other/package.json': { name: 'other' },
        'package.json': { workspaces: ['apps/*'] },
        'pnpm-workspace.yaml': 'packages:\n  - libs/*\n',
        [lockfile]: '{}',
      })
      const found = yield* inspectSome(root)
      expect(found.packageManager.name).toBe(name)
      expect(found.entries).toEqual(['apps/*'])
      expect(found.members.map((member) => member.name)).toEqual(['docs'])
    }),
  )

it.effect('finds members through globs, exact folders and exclusions', () =>
  Effect.gen(function* () {
    const root = yield* repository({
      'package.json': {
        name: '@acme/root',
        workspaces: [
          './packages/**',
          'tools/cli/',
          '{apps,sites}/*',
          '!**/old',
        ],
      },
      'packages/a/package.json': { name: '@acme/a' },
      'packages/group/b/package.json': { name: '@acme/b' },
      'packages/a/node_modules/dep/package.json': { name: 'dep' },
      'packages/a/.cache/package.json': { name: 'hidden' },
      'packages/old/package.json': { name: '@acme/old' },
      'packages/unnamed/package.json': { private: true },
      'packages/broken/package.json': '{ not json',
      'packages/folder-only/readme.md': '',
      'tools/cli/package.json': { name: 'cli' },
      'tools/other/package.json': { name: 'other' },
      'sites/www/package.json': { name: 'www' },
    })
    const found = yield* inspectSome(root)
    expect(found.members.map((member) => [member.folder, member.name])).toEqual(
      [
        ['packages/a', '@acme/a'],
        ['packages/group/b', '@acme/b'],
        ['sites/www', 'www'],
        ['tools/cli', 'cli'],
      ],
    )
    expect(found.rootName).toEqual(Option.some('@acme/root'))
    expect(root.endsWith(found.rootFolder)).toBe(true)
  }),
)

it.effect('names Turbo and Nx when their files exist', () =>
  Effect.gen(function* () {
    const base = { ...docs, 'package.json': { workspaces: ['apps/*'] } }
    const plain = yield* inspectSome(yield* repository(base))
    expect(plain.taskRunners).toEqual([])
    const turbo = yield* repository({ ...base, 'turbo.json': '{}' })
    expect((yield* inspectSome(turbo)).taskRunners).toEqual(['Turbo'])
    const nx = yield* repository({ ...base, 'nx.json': '{}' })
    expect((yield* inspectSome(nx)).taskRunners).toEqual(['Nx'])
  }),
)

/** Repositories where no setup may be offered. */
const leftAlone: ReadonlyArray<readonly [string, RepositoryFiles]> = [
  ['an empty folder', {}],
  ['an ordinary package', { 'package.json': { name: 'app' } }],
  ['an invalid package.json', { 'package.json': '{' }],
  [
    'a pnpm-workspace.yaml with settings only',
    {
      'package.json': { name: 'acme' },
      'pnpm-workspace.yaml': 'onlyBuiltDependencies:\n  - esbuild\n',
    },
  ],
  [
    'an invalid pnpm-workspace.yaml',
    { 'package.json': {}, 'pnpm-workspace.yaml': 'packages: [apps/*' },
  ],
  [
    'pnpm with workspaces only in package.json',
    { 'package.json': { workspaces: ['apps/*'] }, 'pnpm-lock.yaml': '' },
  ],
  [
    'a workspace without members',
    { 'package.json': { workspaces: ['packages/*'] } },
  ],
  [
    'only lerna.json',
    {
      'package.json': { name: 'acme' },
      'lerna.json': '{"packages":["apps/*"]}',
    },
  ],
  [
    'Nx with only tsconfig paths',
    {
      'package.json': { name: 'acme' },
      'nx.json': '{}',
      'tsconfig.base.json': '{"compilerOptions":{"paths":{}}}',
    },
  ],
  ['Rush', { 'rush.json': '{"projects":[]}' }],
  ['a Deno workspace', { 'deno.json': '{"workspace":["./apps/docs"]}' }],
]

it.effect('reads a pnpm list beside an alias that has no anchor', () =>
  Effect.gen(function* () {
    const root = yield* repository({
      ...docs,
      'package.json': {},
      'pnpm-workspace.yaml': 'packages: [apps/*]\ncatalog: *missing\n',
    })
    expect((yield* inspectSome(root)).entries).toEqual(['apps/*'])
  }),
)

for (const [title, files] of leftAlone)
  it.effect(`leaves ${title} alone`, () =>
    Effect.gen(function* () {
      const root = yield* repository({ ...docs, ...files })
      expect(Option.isNone(yield* inspect(root))).toBe(true)
    }),
  )
