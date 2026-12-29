/**
 * Spec for which formatter runs over the SDK files when several settings
 * disagree (issue 67). The rule: `--no-format` beats everything, including
 * `--format biome`; an explicit `--format` flag beats `format: false` in the
 * configuration file; `format: false` beats `sdk.format` in the same file;
 * otherwise `sdk.format` decides and the default is `prettier`. Each case
 * runs the `sdk` command on the petstore fixture and checks what ran: the
 * manifest's `format` option, whether the `biome` command was started, and
 * whether the schema registry was laid out by Prettier. `generate` follows
 * the same rule. `resolveSdkFormat` is the one place the rule lives.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { resolveSdkFormat } from '../../src/commands/target-options'
import {
  fixture,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'
import { recordingSpawner, type SpawnedCommand } from '../support/spawner'

/** These specs run the real SDK generator, so the limit is explicit and generous: 120 s per test. */
vi.setConfig({ testTimeout: 120_000 })

const petstore = fixture('petstore-v3.json')

/** Schema registry of the petstore SDK; Prettier turns its quoted keys into plain ones. */
const registry = 'sdk/resources/pet/pet.schemas.ts'

/** Flags, configuration file, and what must have run. */
const cases = [
  [
    '--no-format beats --format biome',
    ['--no-format', '--format', 'biome'],
    {},
    'none',
  ],
  [
    '--no-format beats --format prettier',
    ['--no-format', '--format', 'prettier'],
    {},
    'none',
  ],
  [
    '--no-format beats sdk.format',
    ['--no-format'],
    { sdk: { format: 'biome' } },
    'none',
  ],
  [
    '--format prettier beats format: false',
    ['--format', 'prettier'],
    { format: false },
    'prettier',
  ],
  [
    '--format biome beats format: false',
    ['--format', 'biome'],
    { format: false },
    'biome',
  ],
  [
    'format: false beats sdk.format: prettier',
    [],
    { format: false, sdk: { format: 'prettier' } },
    'none',
  ],
  [
    'format: false beats sdk.format: biome',
    [],
    { format: false, sdk: { format: 'biome' } },
    'none',
  ],
  [
    'sdk.format decides when nothing overrides it',
    [],
    { sdk: { format: 'biome' } },
    'biome',
  ],
  ['--format none turns a default run off', ['--format', 'none'], {}, 'none'],
] as const

/**
 * Run a command in a fresh folder and read back what ran.
 * @param argv - Command and its flags, without the output folder.
 * @param config - Contents of `specemit.config.json`.
 * @returns A lazy run yielding the exit code, the manifest's SDK `format` option, the commands that were started and the schema registry text.
 */
const ran = (argv: ReadonlyArray<string>, config: object) =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, { 'specemit.config.json': JSON.stringify(config) })
    const calls: Array<SpawnedCommand> = []
    const run = yield* runCommand([...argv, '-o', 'out'], {
      cwd,
      spawner: recordingSpawner(calls),
    })
    const files = yield* snapshot(`${cwd}/out`)
    const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
    return {
      code: run.code,
      format: manifest.targets?.sdk?.options?.format,
      commands: calls.map((call) => call.command),
      registry: files[registry] ?? '',
    }
  })

it.effect.each(cases)('%s', ([, flags, config, expected]) =>
  Effect.gen(function* () {
    const outcome = yield* ran(['sdk', petstore, ...flags], config)
    expect(outcome.code).toBe(0)
    expect(outcome.format).toBe(expected)
    expect(outcome.commands).toEqual(expected === 'biome' ? ['biome'] : [])
    // Only the built-in Prettier rewrites the registry here; the recorded `biome` changes nothing.
    expect(outcome.registry.includes('z.strictObject({"body":')).toBe(
      expected !== 'prettier',
    )
  }),
)

it.effect('generate follows the same rule for its SDK', () =>
  Effect.gen(function* () {
    const config = { sdk: { format: 'biome' } }
    const off = yield* ran(
      ['generate', petstore, '-t', 'sdk', '--no-format'],
      config,
    )
    expect([off.code, off.format, off.commands]).toEqual([0, 'none', []])
    const silenced = yield* ran(['generate', petstore, '-t', 'sdk'], {
      ...config,
      format: false,
    })
    expect([silenced.code, silenced.format]).toEqual([0, 'none'])
    const on = yield* ran(['generate', petstore, '-t', 'sdk'], config)
    expect([on.code, on.format, on.commands]).toEqual([0, 'biome', ['biome']])
  }),
)

it('resolves the SDK formatter in one documented order', () => {
  const both = { format: false, sdk: { format: 'biome' } } as const
  expect(resolveSdkFormat('biome', {}, true)).toBe('none')
  expect(resolveSdkFormat('prettier', both, false)).toBe('prettier')
  expect(resolveSdkFormat(undefined, both, false)).toBe('none')
  expect(resolveSdkFormat(undefined, { sdk: { format: 'biome' } }, false)).toBe(
    'biome',
  )
  expect(resolveSdkFormat(undefined, {}, false)).toBe('prettier')
})
