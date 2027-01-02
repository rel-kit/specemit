/**
 * Spec for what the MCP package needs in the monorepo layout: a matching SDK
 * package, the `fetch` client, TypeScript and no Dockerfile; and for how it
 * depends on the SDK and starts with each package manager.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { readText, snapshot, writeFiles } from '../support/harness'
import {
  realSpawner,
  recordingSpawner,
  type SpawnedCommand,
} from '../support/spawner'
import { petstoreWithPing } from '../support/specs'
import {
  configure,
  generated,
  layoutConfig,
  mcpFolder,
  monorepo,
  readJson,
  sdkFolder,
  specemit,
} from '../support/monorepo'

vi.setConfig({ testTimeout: 180_000 })

/** MCP block of the sample configuration. */
const mcp = { out: mcpFolder, packageName: '@acme/petstore-mcp' }

/** The two ways to write the MCP package alone. */
const mcpAlone = [['mcp'], ['generate', '-t', 'mcp']] as const

/**
 * Require that a run stops before writing.
 * @param cwd - Repository root.
 * @param argv - Arguments.
 * @param message - Text the error must have.
 * @returns A lazy check.
 */
const stops = (cwd: string, argv: ReadonlyArray<string>, message: string) =>
  Effect.gen(function* () {
    const before = yield* snapshot(cwd)
    const run = yield* specemit(cwd, argv)
    expect(run.stderr).toContain(message)
    expect(run.code).toBe(2)
    expect(yield* snapshot(cwd)).toEqual(before)
  })

it.effect('mcp alone needs the SDK package', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    for (const argv of mcpAlone) yield* stops(cwd, argv, 'specemit generate')
    yield* generated(cwd, 'sdk')
    for (const argv of mcpAlone)
      expect((yield* specemit(cwd, argv)).code).toBe(0)
  }),
)

it.effect('an SDK package from another specification is out of date', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk')
    yield* writeFiles(cwd, { 'new.json': yield* petstoreWithPing })
    // Newer documentation in the same package does not make the SDK newer.
    expect((yield* specemit(cwd, ['docs', 'new.json'])).code).toBe(0)
    for (const [command, ...rest] of mcpAlone)
      yield* stops(
        cwd,
        [command, 'new.json', ...rest],
        'another version of the specification',
      )
  }),
)

it.effect('an SDK package with another grouping does not fit', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk')
    yield* stops(
      cwd,
      ['mcp', '--group-by', 'tag'],
      'groups its methods differently',
    )
  }),
)

it.effect.each([
  ['"sdk.client" is "axios"', { sdk: { client: 'axios' } }],
  ['"sdk.language" is "javascript"', { sdk: { language: 'javascript' } }],
  ['dockerfile', { mcp: { ...mcp, dockerfile: true } }],
] as const)('%s is refused', ([message, config]) =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({ config })
    yield* stops(cwd, ['generate', '-t', 'sdk', '-t', 'mcp'], message)
    yield* stops(cwd, ['mcp'], message)
  }),
)

it.effect.each([
  ['bun@1.5.0', 'workspace:*', 'bun run src/index.ts'],
  ['npm@11.0.0', '*', 'jiti/register src/index.ts'],
] as const)('with %s the SDK range is %s', ([packageManager, range, command]) =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({ packageManager })
    yield* generated(cwd, 'sdk', 'mcp')
    const manifest = yield* readJson(cwd, `${mcpFolder}/package.json`)
    expect(manifest.dependencies['@acme/petstore']).toBe(range)
    expect(manifest.scripts['start:stdio']).toContain(command)
    expect(Object.keys(manifest.scripts)).not.toContain('build')
    expect(manifest.private).toBe(true)
    const files = yield* snapshot(`${cwd}/${mcpFolder}`)
    expect(
      Object.keys(files).filter((file) => /resources|sdk/.test(file)),
    ).toEqual([])
  }),
)

it.live('--verify checks the MCP package with the SDK', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    const calls: Array<SpawnedCommand> = []
    const run = yield* specemit(
      cwd,
      ['generate', '-t', 'sdk', '-t', 'mcp', '--verify'],
      { spawner: recordingSpawner(calls) },
    )
    expect(run.code).toBe(0)
    expect(calls.map((call) => call.command)).toEqual(['node', 'node'])
    const compiled = yield* specemit(cwd, ['mcp', '--verify'], {
      spawner: realSpawner,
    })
    expect(compiled.stderr).not.toContain('error TS')
    expect(compiled.code).toBe(0)
  }),
)

it.effect('without sdk.packageName the name of the last run stays', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    yield* generated(cwd, 'sdk')
    const { sdk: _sdk, ...unnamed } = layoutConfig
    const flags = yield* configure(cwd, unnamed)
    expect((yield* specemit(cwd, ['mcp', ...flags])).code).toBe(0)
    expect(yield* readText(`${cwd}/${mcpFolder}/package.json`)).toContain(
      '"@acme/petstore"',
    )
    expect((yield* readJson(cwd, `${sdkFolder}/package.json`)).name).toBe(
      '@acme/petstore',
    )
  }),
)
