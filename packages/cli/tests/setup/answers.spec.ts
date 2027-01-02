/**
 * Spec for the folder and name questions of the monorepo setup: an answer that
 * cannot be used is explained and asked for again, a wrong `--out` ends the
 * run, and a wrong specification stops it before these questions.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { fixture, snapshot, writeFiles } from '../support/harness'
import { readJson } from '../support/monorepo'
import { askedIds, init, plainMonorepo } from '../support/setup'

vi.setConfig({ testTimeout: 120_000 })

/** Flags that write the configuration as JSON, for assertions. */
const json = ['--config', 'specemit.config.json']

/** A workspace that excludes one folder. */
const excluding = {
  'package.json': {
    name: 'acme',
    packageManager: 'bun@1.5.0',
    workspaces: ['apps/*', 'packages/*', '!packages/old'],
  },
}

it.effect.each([
  ['../elsewhere', 'is not a folder below the monorepo root'],
  ['.', 'is not a folder below the monorepo root'],
  ['packages/old', 'The workspace excludes ./packages/old'],
  ['packages/ui', './packages/ui already holds another package'],
  ['notes.txt', './notes.txt is a file'],
] as const)(
  'SDK folder %s is explained and asked for again',
  ([folder, problem]) =>
    Effect.gen(function* () {
      const cwd = yield* plainMonorepo({ ...excluding, 'notes.txt': 'mine' })
      const run = yield* init(cwd, { out: [folder, 'packages/new/'] }, json)
      expect(run.code).toBe(0)
      expect(run.stderr).toContain(problem)
      const config = yield* readJson(cwd, 'specemit.config.json')
      expect(config.out).toBe('./packages/new')
      expect(config.sdk.packageName).toBe('@acme/new')

      const before = yield* snapshot(cwd)
      const flag = yield* init(cwd, {}, [
        '-o',
        folder,
        '--config',
        'other.json',
      ])
      expect(flag.code).toBe(2)
      expect(flag.stderr).toContain('--out cannot be used')
      expect(flag.stderr).toContain(problem)
      expect(yield* snapshot(cwd)).toEqual(before)
    }),
)

it.effect('the MCP folder cannot overlap the SDK or hold a package', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo({
      'packages/mcp/package.json': { name: '@acme/billing-mcp' },
    })
    const run = yield* init(
      cwd,
      {
        targets: [['sdk', 'mcp']],
        'mcp.out': [
          './packages/mcp',
          './packages/petstore/mcp',
          './packages/petstore-mcp',
        ],
      },
      json,
    )
    expect(run.code).toBe(0)
    expect(run.stderr).toContain('./packages/mcp already holds another package')
    expect(run.stderr).toContain('overlaps the SDK package')
    const config = yield* readJson(cwd, 'specemit.config.json')
    expect(config.mcp).toEqual({
      out: './packages/petstore-mcp',
      packageName: '@acme/petstore-mcp',
    })
  }),
)

it.effect('a taken or invalid name is explained and asked for again', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const run = yield* init(
      cwd,
      {
        targets: [['sdk', 'mcp']],
        'sdk.packageName': ['@Acme/UI', '@acme/root', '!!', '@Acme/Pets'],
        'mcp.packageName': ['@acme/pets', '@acme/tools'],
      },
      json,
    )
    expect(run.code).toBe(0)
    expect(run.stderr).toContain('@acme/ui is already used by packages/ui')
    expect(run.stderr).toContain('already used by the monorepo root')
    expect(run.stderr).toContain('"!!" is not a valid package name')
    expect(run.stderr).toContain(
      '@acme/pets is already used by ./packages/petstore',
    )
    const config = yield* readJson(cwd, 'specemit.config.json')
    expect(config.sdk.packageName).toBe('@acme/pets')
    expect(config.mcp.packageName).toBe('@acme/tools')
  }),
)

it.effect('a saved name is used unless another package has it', () =>
  Effect.gen(function* () {
    const saved = (packageName: string) =>
      plainMonorepo({ 'specemit.config.json': { sdk: { packageName } } })
    const free = yield* init(yield* saved('@acme/pets'))
    expect(free.code).toBe(0)
    expect(askedIds(free)).not.toContain('sdk.packageName')

    const taken = yield* init(yield* saved('@acme/ui'))
    expect(taken.code).toBe(0)
    expect(taken.stderr).toContain('@acme/ui is already used by packages/ui')
    expect(askedIds(taken)).toContain('sdk.packageName')
  }),
)

it.effect('a wrong specification is reported first, with exit 3', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    yield* writeFiles(cwd, { 'bad.json': '{"openapi":"3.1.0"}' })
    const before = yield* snapshot(cwd)
    for (const input of ['./bad.json', './missing.json']) {
      const run = yield* init(cwd, { input: [input] })
      expect(run.code).toBe(3)
      expect(askedIds(run)).toEqual(['monorepo', 'input'])
    }
    expect(yield* snapshot(cwd)).toEqual(before)
  }),
)

it.effect('a Postman collection names the folder by its own title', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const input = fixture('artifact-workflows/golden/postman.json')
    const run = yield* init(cwd, { input: [input] })
    expect(run.stderr).not.toContain('error:')
    expect(run.code).toBe(0)
    const folder = run.asked.find(({ id }) => id === 'out')?.suggested
    expect(folder).toMatch(/^\.\/packages\/[a-z0-9-]+$/)
    expect(folder).not.toContain('collection')
  }),
)
