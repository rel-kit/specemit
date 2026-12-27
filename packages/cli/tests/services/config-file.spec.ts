/**
 * Spec for `ConfigFile` and `defineConfig`: a valid TypeScript config drives a
 * command with no flags, `--config` selects another file, an unknown key or an
 * invalid value fails with exit 2 naming the key, a missing explicit file is a
 * usage error, and a flag overrides the config value.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { defineConfig } from '../../src/index'
import type { JsonRecord } from '../../src/json.types'
import {
  fixture,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'

/**
 * A `specemit.config.ts` body without imports, so it loads before the package is built.
 * @param config - Exported object.
 * @returns TypeScript source.
 */
const tsConfig = (config: JsonRecord) =>
  `const config: Record<string, object | string> = ${JSON.stringify(config)}\nexport default config\n`

it('defineConfig returns its argument unchanged', () => {
  const config = { input: './openapi.yaml', targets: ['sdk', 'docs'] as const }
  expect(defineConfig({ ...config, targets: [...config.targets] })).toEqual({
    input: './openapi.yaml',
    targets: ['sdk', 'docs'],
  })
})

it.effect(
  'a valid specemit.config.ts supplies input, output folder and options with no prompts',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, {
        'specemit.config.ts': tsConfig({
          input: fixture('petstore-v3.json'),
          out: 'from-config',
          openapi: { format: 'json' },
        }),
      })
      const run = yield* runCommand(['convert'], { cwd })
      expect(run.code).toBe(0)
      expect(
        Object.keys(yield* snapshot(`${cwd}/from-config/openapi`)),
      ).toEqual(['openapi.json'])
    }),
)

it.effect('--config selects a file and a flag overrides its value', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, {
      'configs/ci.json': JSON.stringify({
        input: fixture('petstore-v3.json'),
        out: 'ci-out',
        openapi: { format: 'json' },
      }),
    })
    const run = yield* runCommand(
      [
        'convert',
        '--config',
        'configs/ci.json',
        '--format',
        'yaml',
        '-o',
        'flag-out',
      ],
      { cwd },
    )
    expect(run.code).toBe(0)
    expect(Object.keys(yield* snapshot(`${cwd}/flag-out/openapi`))).toEqual([
      'openapi.yaml',
    ])
    expect(yield* snapshot(`${cwd}/ci-out`)).toEqual({})
  }),
)

it.effect('an unknown key fails with exit 2 naming it', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, {
      'specemit.config.ts': tsConfig({ input: 'x.json', inptu: 'typo' }),
    })
    const run = yield* runCommand(['inspect', '--json'], { cwd, json: true })
    expect(run.code).toBe(2)
    expect(JSON.parse(run.stdout).error).toMatchObject({
      tag: 'Cli.ConfigInvalid',
      message: expect.stringContaining('"inptu"'),
    })
  }),
)

it.effect(
  'an unknown target or invalid option value fails with exit 2 naming the key',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, {
        'bad-target.json': JSON.stringify({ targets: ['sdk', 'graphql'] }),
        'bad-format.json': JSON.stringify({ openapi: { format: 'xml' } }),
      })
      const target = yield* runCommand(
        ['inspect', '--config', 'bad-target.json'],
        { cwd },
      )
      const format = yield* runCommand(
        ['inspect', '--config', 'bad-format.json'],
        { cwd },
      )
      expect([target.code, format.code]).toEqual([2, 2])
      expect(target.stderr).toContain('"targets[1]"')
      expect(format.stderr).toContain('"openapi.format"')
    }),
)

it.effect('a missing --config file is a usage error', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['inspect', 'x.json', '--config', 'nope.ts'],
      { cwd },
    )
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('nope.ts')
  }),
)

it.effect(
  'a config importing defineConfig from specemit loads where specemit is not installed',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, {
        'specemit.config.ts': `import { defineConfig } from 'specemit'\n\nexport default defineConfig(${JSON.stringify({ input: fixture('petstore-v3.json') })})\n`,
      })
      const run = yield* runCommand(['inspect', '--json'], { cwd, json: true })
      expect(run.code).toBe(0)
      expect(JSON.parse(run.stdout).result.operations).toBe(19)
    }),
)
