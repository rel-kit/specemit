/**
 * Spec for what the monorepo setup of `init` asks: when it is offered, the
 * order of its questions, and what each answer to the first question and the
 * targets leads to. Runs without the setup write what `init` always wrote.
 */
import { expect, it, vi } from '@effect/vitest'
import * as ConfigProvider from 'effect/ConfigProvider'
import * as Effect from 'effect/Effect'
import {
  fixture,
  readText,
  runDetected,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'
import { readJson } from '../support/monorepo'
import { askedIds, init, plainMonorepo } from '../support/setup'

vi.setConfig({ testTimeout: 120_000 })

/** Flags that write the configuration as JSON, for assertions. */
const json = ['--config', 'specemit.config.json']

/** An existing configuration with the layout. */
const configured = {
  layout: 'monorepo',
  out: './packages/petstore',
  sdk: { packageName: '@acme/petstore' },
}

it.effect('asks every question in order and suggests the answers', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo({ 'turbo.json': {} })
    const run = yield* init(cwd, { targets: [['sdk', 'mcp']] }, ['--dry-run'])
    expect(run.code).toBe(0)
    expect(askedIds(run)).toEqual([
      'monorepo',
      'input',
      'targets',
      'out',
      'mcp.out',
      'sdk.packageName',
      'mcp.packageName',
      'apps',
    ])
    expect(run.asked[0]?.message).toContain('Bun and Turbo')
    expect(run.asked[0]?.message).toContain('add it to the workspace')
    const suggested = run.asked.flatMap(({ suggested }) => suggested ?? [])
    expect(suggested).toEqual([
      './packages/petstore',
      './packages/mcp',
      '@acme/petstore',
      '@acme/mcp',
    ])
  }),
)

it.effect('declining asks and writes what init always did', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const before = yield* snapshot(cwd)
    // The specification is not read, as before.
    const run = yield* init(
      cwd,
      { monorepo: [false], input: ['./missing.yaml'] },
      json,
    )
    expect(run.code).toBe(0)
    expect(askedIds(run)).toEqual(['monorepo', 'input', 'targets', 'out'])
    const { 'specemit.config.json': config, ...rest } = yield* snapshot(cwd)
    expect(rest).toEqual(before)
    expect(JSON.parse(config ?? '')).toEqual({
      input: './missing.yaml',
      out: './specemit',
      targets: ['sdk'],
    })
  }),
)

it.effect('selecting only mcp includes sdk and says so', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const run = yield* init(cwd, { targets: [['mcp']] }, json)
    expect(run.code).toBe(0)
    expect(run.stderr).toContain('The MCP server uses the SDK package')
    const config = yield* readJson(cwd, 'specemit.config.json')
    expect(config.targets).toEqual(['sdk', 'mcp'])
    expect(yield* readText(`${cwd}/packages/mcp/package.json`)).toContain(
      '"@acme/petstore": "workspace:*"',
    )
  }),
)

it.effect('selecting neither sdk nor mcp only saves the configuration', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const before = yield* snapshot(cwd)
    const run = yield* init(cwd, { targets: [['docs']] }, json)
    expect(run.code).toBe(0)
    const { 'specemit.config.json': config, ...rest } = yield* snapshot(cwd)
    expect(rest).toEqual(before)
    expect(JSON.parse(config ?? '')).not.toHaveProperty('layout')
  }),
)

it.effect.each([
  ['declining', { monorepo: [false] }, []],
  ['selecting neither', {}, ['-t', 'docs']],
] as const)('%s keeps a layout that is configured', ([, answers, flags]) =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo({ 'specemit.config.json': configured })
    const run = yield* init(cwd, answers, flags)
    expect(run.code).toBe(0)
    expect(yield* readJson(cwd, 'specemit.config.json')).toMatchObject(
      configured,
    )
    expect(yield* snapshot(`${cwd}/packages/petstore`)).toEqual({})
  }),
)

it.effect.each([
  ['--yes', true, ['--yes']],
  ['--json', true, ['--json']],
  ['no terminal', false, []],
  ['CI', true, []],
] as const)('%s offers no setup', ([name, terminal, flags]) =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const before = yield* snapshot(cwd)
    const argv = ['init', fixture('petstore-v3.json'), '-t', 'sdk', ...json]
    const run = yield* runDetected([...argv, ...flags], {
      cwd,
      terminal,
    }).pipe(
      Effect.provide(
        ConfigProvider.layer(
          ConfigProvider.fromUnknown(name === 'CI' ? { CI: 'true' } : {}),
        ),
      ),
    )
    expect(run.code).toBe(0)
    const { 'specemit.config.json': config, ...rest } = yield* snapshot(cwd)
    expect(rest).toEqual(before)
    expect(JSON.parse(config ?? '')).not.toHaveProperty('layout')
  }),
)

it.effect('a folder without a workspace is not asked about one', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, {
      'package.json': '{"name":"single"}',
      'nx.json': '{}',
      'lerna.json': '{"packages":["libs/*"]}',
      'libs/a/package.json': '{"name":"a"}',
    })
    const run = yield* init(cwd)
    expect(run.code).toBe(0)
    expect(askedIds(run)).toEqual(['input', 'targets', 'out'])
  }),
)
