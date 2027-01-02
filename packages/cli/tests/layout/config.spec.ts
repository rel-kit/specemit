/**
 * Spec for the configuration keys of the monorepo layout: what is missing, does
 * not apply or overlaps is named with exit 2 and nothing is written, and the
 * default layout's `--json` result gains no key.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { snapshot } from '../support/harness'
import {
  configure,
  generatedWith,
  layoutConfig,
  mcpFolder,
  monorepo,
  sdkFolder,
  specemit,
} from '../support/monorepo'

vi.setConfig({ testTimeout: 120_000 })

/** Specification every configuration reads. */
const input = layoutConfig.input ?? ''

it.effect.each([
  ['mcp.out', { mcp: { packageName: '@acme/petstore-mcp' } }],
  ['mcp.packageName', { mcp: { out: mcpFolder } }],
] as const)('mcp without %s writes nothing', ([key, config]) =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({ config })
    const before = yield* snapshot(cwd)
    const run = yield* specemit(cwd, ['generate', '-t', 'sdk', '-t', 'mcp'])
    expect(run.code).toBe(2)
    expect(run.stderr).toContain(`"${key}"`)
    expect(yield* snapshot(cwd)).toEqual(before)
  }),
)

it.effect.each(['out', 'packageName'])(
  'mcp.%s without the layout is refused',
  (key) =>
    Effect.gen(function* () {
      const cwd = yield* monorepo()
      const flags = yield* configure(cwd, {
        input,
        out: 'gen',
        mcp: { [key]: 'x' },
      })
      const run = yield* specemit(cwd, ['convert', ...flags])
      expect(run.code).toBe(2)
      expect(run.stderr).toContain(`"mcp.${key}"`)
      expect(yield* snapshot(`${cwd}/gen`)).toEqual({})
    }),
)

it.effect.each([
  ['the same folder', sdkFolder, []],
  ['another spelling of it', sdkFolder.toUpperCase(), []],
  ['a folder in the SDK package', `./${sdkFolder}/mcp`, []],
  ['a folder that holds it', 'packages', []],
  ['--out that holds it', mcpFolder, ['--out', 'packages']],
] as const)('%s for both packages is refused', ([, out, flags]) =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({
      config: { mcp: { out, packageName: '@acme/petstore-mcp' } },
    })
    const before = yield* snapshot(cwd)
    const run = yield* specemit(cwd, ['generate', '-t', 'sdk', ...flags])
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('"mcp.out"')
    expect(yield* snapshot(cwd)).toEqual(before)
  }),
)

it.effect('a folder whose name only starts like the other is fine', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({
      config: { mcp: { out: `${sdkFolder}..x`, packageName: 'p' } },
    })
    expect((yield* specemit(cwd, ['convert'])).code).toBe(0)
  }),
)

it.effect('a package needs a workspace', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo({ files: { 'package.json': { name: 'solo' } } })
    const run = yield* specemit(cwd, ['sdk'])
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('layout: "monorepo" needs')
  }),
)

it.effect('the default layout adds nothing to --json or the manifest', () =>
  Effect.gen(function* () {
    const cwd = yield* monorepo()
    const flags = yield* configure(cwd, { input, out: 'gen' })
    const result = yield* generatedWith(cwd, flags, 'openapi')
    expect(Object.keys(result)).toEqual([
      'outDir',
      'manifest',
      'dryRun',
      'written',
      'targets',
      'diagnostics',
    ])
    const files = yield* snapshot(`${cwd}/gen`)
    expect(files['specemit.manifest.json']).not.toContain('layout')
    expect(files).toHaveProperty('openapi/openapi.json')
  }),
)
