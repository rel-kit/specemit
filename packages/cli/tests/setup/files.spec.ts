/**
 * Spec for the files the monorepo setup writes: the packages, the workspace
 * entry, the picked apps and the configuration file, each in the form the
 * repository's package manager and Prettier configuration expect.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { check, resolveConfig } from 'prettier'
import { readText, snapshot } from '../support/harness'
import { readJson } from '../support/monorepo'
import { init, plainMonorepo } from '../support/setup'

vi.setConfig({ testTimeout: 120_000 })

it.effect('writes the packages and edits only the picked app', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const before = yield* snapshot(cwd)
    const run = yield* init(cwd, {
      targets: [['sdk', 'docs']],
      apps: [['apps/docs']],
    })
    expect(run.code).toBe(0)
    const after = yield* snapshot(cwd)
    const changed = Object.keys(before).filter((f) => after[f] !== before[f])
    expect(changed).toEqual(['apps/docs/package.json'])
    expect(JSON.parse(after['apps/docs/package.json'] ?? '')).toEqual({
      name: 'docs',
      private: true,
      dependencies: { '@acme/petstore': 'workspace:*' },
    })
    expect(after).toHaveProperty(['packages/petstore/src/index.ts'])
    expect(after).toHaveProperty([
      'packages/petstore/references/docs/reference/index.mdx',
    ])
    const config = after['specemit.config.ts'] ?? ''
    expect(config).toContain('"layout": "monorepo"')
    expect(config).toContain('"docs"')
    expect(run.stdout).toContain('Edited apps/docs/package.json')
    // Both needs of a TypeScript-only package are named.
    expect(run.stderr).toContain('a bundler, or a runtime')
    expect(run.stderr).toContain('"moduleResolution": "bundler"')
  }),
)

it.effect('a JavaScript SDK needs no note about TypeScript', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo({
      'specemit.config.json': { sdk: { language: 'javascript' } },
    })
    const run = yield* init(cwd)
    expect(run.code).toBe(0)
    expect(run.stderr).not.toContain('moduleResolution')
  }),
)

it.effect.each([
  ['npm@11.0.0', '*'],
  ['pnpm@11.0.0', 'workspace:*'],
] as const)('%s gets its workspace entry and range %s', ([manager, range]) =>
  Effect.gen(function* () {
    const pnpm = manager.startsWith('pnpm')
    const cwd = yield* plainMonorepo({
      'package.json': {
        name: 'acme',
        packageManager: manager,
        ...(pnpm ? {} : { workspaces: ['apps/*'] }),
      },
      ...(pnpm
        ? { 'pnpm-workspace.yaml': '# apps\npackages:\n  - apps/*\n' }
        : {}),
    })
    const run = yield* init(cwd, { apps: [['apps/web']] })
    expect(run.code).toBe(0)
    const app = yield* readJson(cwd, 'apps/web/package.json')
    expect(app.dependencies).toEqual({ '@acme/petstore': range })
    if (pnpm)
      expect(yield* readText(`${cwd}/pnpm-workspace.yaml`)).toBe(
        '# apps\npackages:\n  - apps/*\n  - packages/petstore\n',
      )
    else
      expect((yield* readJson(cwd, 'package.json')).workspaces).toEqual([
        'apps/*',
        'packages/petstore',
      ])
  }),
)

it.effect('packages kept in libs go there, without a new entry', () =>
  Effect.gen(function* () {
    const root = {
      name: 'acme',
      packageManager: 'bun@1.5.0',
      workspaces: ['apps/*', 'libs/*'],
    }
    const cwd = yield* plainMonorepo({
      'package.json': root,
      'libs/core/package.json': { name: 'core' },
    })
    const run = yield* init(cwd)
    expect(run.code).toBe(0)
    expect(yield* snapshot(`${cwd}/libs/petstore`)).toHaveProperty([
      'package.json',
    ])
    expect(yield* readJson(cwd, 'package.json')).toEqual(root)
  }),
)

it.effect('the configuration passes the Prettier check of the repository', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo({
      '.prettierrc': { semi: false, singleQuote: true, tabWidth: 4 },
    })
    expect((yield* init(cwd)).code).toBe(0)
    const file = `${cwd}/specemit.config.ts`
    const text = yield* readText(file)
    expect(text).toContain("    layout: 'monorepo',")
    const passes = yield* Effect.promise(async () =>
      check(text, { ...(await resolveConfig(file)), filepath: file }),
    )
    expect(passes).toBe(true)
  }),
)

it.effect('a Prettier configuration that cannot load changes nothing', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo({
      '.prettierrc': { plugins: ['prettier-plugin-that-is-not-installed'] },
    })
    expect((yield* init(cwd)).code).toBe(0)
    const text = yield* readText(`${cwd}/specemit.config.ts`)
    expect(text).toContain('  "layout": "monorepo",')
  }),
)
