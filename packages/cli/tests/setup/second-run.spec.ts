/**
 * Spec for running the monorepo setup again: saved answers are not asked for,
 * the same packages are updated, nothing is added twice, and a dependency that
 * is there in another form changes only on a yes.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { readText, snapshot, writeFiles } from '../support/harness'
import { readJson } from '../support/monorepo'
import { askedIds, init, plainMonorepo } from '../support/setup'

vi.setConfig({ testTimeout: 120_000 })

it.effect('a second run with the same answers changes nothing', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo({
      'package.json': {
        name: '@acme/root',
        packageManager: 'bun@1.5.0',
        workspaces: ['apps/*'],
      },
    })
    const answers = { targets: [['sdk', 'mcp']], apps: [['apps/web']] }
    expect((yield* init(cwd, answers)).code).toBe(0)
    // What an install leaves in a package.
    yield* writeFiles(cwd, {
      'packages/petstore/node_modules/zod/package.json': '{"name":"zod"}',
      'packages/petstore/node_modules/zod/index.js': '',
    })
    const before = yield* snapshot(cwd)
    const run = yield* init(cwd, { apps: [['apps/web']] })
    expect(run.code).toBe(0)
    expect(askedIds(run)).toEqual(['monorepo', 'apps', 'install', 'overwrite'])
    expect(run.asked.find(({ id }) => id === 'apps')?.options).toEqual([
      'apps/docs',
      'apps/web',
    ])
    expect(run.stderr).not.toContain('already used')
    expect(yield* snapshot(cwd)).toEqual(before)
  }),
)

it.effect('generated packages are not offered when only sdk is selected', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    expect((yield* init(cwd, { targets: [['sdk', 'mcp']] })).code).toBe(0)
    const run = yield* init(cwd, {}, ['-t', 'sdk'])
    expect(run.code).toBe(0)
    expect(run.asked.find(({ id }) => id === 'apps')?.options).toEqual([
      'apps/docs',
      'apps/web',
      'packages/ui',
    ])
  }),
)

it.effect.each([
  ['dependencies', '1.2.3', true],
  ['devDependencies', 'workspace:*', true],
  ['dependencies', '1.2.3', false],
] as const)(
  '%s %s is replaced only after a yes (%s)',
  ([group, version, yes]) =>
    Effect.gen(function* () {
      const app = { name: 'web', [group]: { '@acme/petstore': version } }
      const cwd = yield* plainMonorepo({ 'apps/web/package.json': app })
      const run = yield* init(cwd, {
        apps: [['apps/web']],
        'replace.apps/web': [yes],
      })
      expect(run.code).toBe(0)
      const question = run.asked.find(({ id }) => id === 'replace.apps/web')
      expect(question?.message).toContain(`${version} in ${group}`)
      const after = yield* readJson(cwd, 'apps/web/package.json')
      if (!yes) return expect(after).toEqual(app)
      expect(after.dependencies).toEqual({ '@acme/petstore': 'workspace:*' })
      expect(after.devDependencies ?? {}).toEqual({})
    }),
)

it.effect('a correct dependency leaves the file as it is', () =>
  Effect.gen(function* () {
    const text =
      '{ "name": "web",\n  "dependencies": {"@acme/petstore": "workspace:*"} }'
    const cwd = yield* plainMonorepo({ 'apps/web/package.json': text })
    const run = yield* init(cwd, { apps: [['apps/web']] })
    expect(run.code).toBe(0)
    expect(askedIds(run)).not.toContain('replace.apps/web')
    expect(yield* readText(`${cwd}/apps/web/package.json`)).toBe(text)
  }),
)
