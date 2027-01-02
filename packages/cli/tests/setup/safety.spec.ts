/**
 * Spec for what the monorepo setup leaves alone: a cancelled question, a
 * target that cannot be generated, a file in the way, a kept configuration and
 * a dry run change nothing, and a write that fails partway says what changed.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { Prompter } from '../../src/services/prompter.service'
import { snapshot } from '../support/harness'
import { askedIds, init, plainMonorepo } from '../support/setup'

vi.setConfig({ testTimeout: 120_000 })

it.effect.each([
  'monorepo',
  'input',
  'targets',
  'out',
  'mcp.out',
  'sdk.packageName',
  'mcp.packageName',
  'apps',
  'replace.apps/web',
  'install',
  'overwrite',
])('cancelling %s changes nothing and exits 130', (question) =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo({
      'specemit.config.json': {},
      'apps/web/package.json': {
        name: 'web',
        dependencies: { '@acme/petstore': '1.0.0' },
      },
    })
    const before = yield* snapshot(cwd)
    const run = yield* init(cwd, {
      targets: [['sdk', 'mcp']],
      apps: [['apps/web']],
      'replace.apps/web': [true],
      [question]: [Prompter.cancel],
    })
    expect(run.code).toBe(130)
    expect(askedIds(run).at(-1)).toBe(question)
    expect(yield* snapshot(cwd)).toEqual(before)
  }),
)

it.effect('a target that cannot be generated changes nothing', () =>
  Effect.gen(function* () {
    // The MCP package needs the fetch client, which only generation checks.
    const cwd = yield* plainMonorepo({
      'specemit.config.json': { sdk: { client: 'axios' } },
    })
    const before = yield* snapshot(cwd)
    const run = yield* init(cwd, { targets: [['sdk', 'mcp']] })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('fetch')
    expect(yield* snapshot(cwd)).toEqual(before)

    const other = yield* plainMonorepo({
      'specemit.config.json': { mcp: { tags: ['no-such-tag'] } },
    })
    const untouched = yield* snapshot(other)
    const empty = yield* init(other, { targets: [['sdk', 'mcp']] })
    expect(empty.code).toBe(1)
    expect(yield* snapshot(other)).toEqual(untouched)
  }),
)

it.effect('a file in the way of the second package changes nothing', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo({ 'packages/mcp/README.md': 'mine' })
    const before = yield* snapshot(cwd)
    const run = yield* init(cwd, { targets: [['sdk', 'mcp']] })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('packages/mcp/README.md')
    expect(yield* snapshot(cwd)).toEqual(before)
  }),
)

it.effect('keeping the existing configuration changes nothing', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo({ 'specemit.config.json': {} })
    const before = yield* snapshot(cwd)
    const answers = {
      overwrite: [false],
      install: [true],
      apps: [['apps/web']],
    }
    // The test platform dies on any process, so an install would fail the run.
    const run = yield* init(cwd, answers)
    expect(run.code).toBe(0)
    expect(run.stderr).toContain('Nothing was written.')
    expect(yield* snapshot(cwd)).toEqual(before)
  }),
)

it.effect('a dry run lists every file and changes nothing', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo({
      'package.json': {
        name: 'acme',
        packageManager: 'bun@1.5.0',
        workspaces: ['apps/*'],
      },
    })
    const before = yield* snapshot(cwd)
    const run = yield* init(cwd, { apps: [['apps/web']] }, ['--dry-run'])
    expect(run.code).toBe(0)
    expect(askedIds(run)).not.toContain('install')
    for (const line of [
      'Would write specemit.config.ts',
      'Would edit package.json',
      'Would edit apps/web/package.json',
      '+ ./packages/petstore/src/index.ts',
    ])
      expect(run.stdout).toContain(line)
    expect(yield* snapshot(cwd)).toEqual(before)
  }),
)

it.effect('a write that fails partway names it and what changed', () =>
  Effect.gen(function* () {
    // The configuration's folder is a file, so writing it fails after the SDK.
    const cwd = yield* plainMonorepo({ blocked: 'a file' })
    const app = yield* snapshot(`${cwd}/apps`)
    const run = yield* init(cwd, { apps: [['apps/web']], install: [true] }, [
      '--config',
      'blocked/specemit.config.json',
    ])
    expect(run.code).toBe(1)
    expect(run.stderr).toContain('Could not write blocked/specemit.config.json')
    expect(run.stderr).toContain('These files were already changed:')
    for (const file of Object.keys(yield* snapshot(`${cwd}/packages/petstore`)))
      expect(run.stderr).toContain(`packages/petstore/${file}`)
    expect(yield* snapshot(`${cwd}/apps`)).toEqual(app)
  }),
)

it.effect('a package that fails partway lists its own files too', () =>
  Effect.gen(function* () {
    // `--force` writes around other files, but a folder cannot be replaced.
    const cwd = yield* plainMonorepo({
      'packages/petstore/README.md/note.txt': 'mine',
    })
    const run = yield* init(cwd, {}, ['--force'])
    expect(run.code).toBe(1)
    expect(run.stderr).toMatch(
      /Could not write \S*packages\/petstore\/README\.md/,
    )
    const written = Object.keys(
      yield* snapshot(`${cwd}/packages/petstore`),
    ).filter((file) => file !== 'README.md/note.txt')
    expect(written.length).toBeGreaterThan(0)
    for (const file of written)
      expect(run.stderr).toContain(`packages/petstore/${file}`)
    expect(yield* snapshot(cwd)).not.toHaveProperty(['specemit.config.ts'])
  }),
)
