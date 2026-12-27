/**
 * Spec for the root command: `--version` prints the package version,
 * `specemit --help` lists every command with a description and every shared
 * option, each subcommand's `--help` lists its own options, the `--target`
 * help of `generate` and `init` names exactly the choices it accepts (so
 * `docs` is listed), running with no
 * subcommand enters the generate flow (without a terminal or config it exits 2
 * naming the input), and an unknown option exits 2.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import packageJson from '../../package.json'
import { generatableTargets } from '../../src/commands/generate.targets'
import { runCommand, tempDir } from '../support/harness'

/** Every command that appears in `specemit --help`. */
const commands = [
  'init',
  'generate',
  'sdk',
  'scalar',
  'postman',
  'mcp',
  'convert',
  'inspect',
  'schema',
]

/** Every shared option, as it appears in help. */
const sharedOptions = [
  '--config',
  '--out',
  '-o',
  '--header',
  '-H',
  '--timeout',
  '--no-bundle',
  '--verify',
  '--force',
  '--dry-run',
  '--yes',
  '-y',
  '--json',
]

it.effect('--version prints the package version', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['--version'], { cwd })
    expect(run.code).toBe(0)
    expect(run.stdout.trim()).toBe(`specemit v${packageJson.version}`)
  }),
)

it.effect(
  '--help lists every command with a description and every shared option',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(['--help'], { cwd })
      expect(run.code).toBe(0)
      for (const command of commands)
        expect(run.stdout).toMatch(new RegExp(`^\\s+${command}\\s+\\S`, 'm'))
      for (const option of sharedOptions) expect(run.stdout).toContain(option)
      expect(run.stdout).not.toContain('--wizard')
    }),
)

it.effect.each([
  [['convert'], ['--format', '--provenance']],
  [['init'], ['--target', '-t']],
  [['inspect'], ['spec']],
  [['generate'], ['--target', '-t']],
  [['schema'], ['--to', 'schema']],
  [['scalar'], ['--no-server']],
  [
    ['sdk'],
    ['--client', '--language', '--package-name', '--tests', '--format'],
  ],
  [
    ['postman'],
    ['--folders', '--request-names', '--examples', '--include-auth'],
  ],
  [
    ['postman', 'sync'],
    ['--collection', '--sync-examples', '--delete-orphans', '--report'],
  ],
  [
    ['mcp'],
    [
      '--transport',
      '--name',
      '--tag',
      '--exclude-tag',
      '--operation',
      '--exclude-operation',
      '--method',
      '--read-only',
      '--include-deprecated',
      '--base-url',
      '--dockerfile',
      '--allow-large',
    ],
  ],
  [
    ['mcp', 'serve'],
    ['--port', '--tag', '--read-only', '--base-url'],
  ],
] as const)(
  '%j --help lists its own options and the shared ones',
  ([command, own]) =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand([...command, '--help'], { cwd })
      expect(run.code).toBe(0)
      for (const option of [...own, ...sharedOptions])
        expect(run.stdout).toContain(option)
    }),
)

it.effect.each([['generate'], ['init']] as const)(
  '%s --help describes --target with exactly the accepted choices',
  ([command]) =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand([command, '--help'], { cwd })
      const line =
        run.stdout.split('\n').find((l) => l.includes('--target')) ?? ''
      const described = /repeatable: ([a-z]+(?:, [a-z]+)*)/
        .exec(line)?.[1]
        ?.split(', ')
      const choices = /\(choices: ([a-z, ]+)\)/.exec(line)?.[1]?.split(', ')
      expect(described).toEqual(choices)
      expect(choices).toEqual([...generatableTargets])
    }),
)

it.effect('no subcommand and nothing to ask exits 2 naming the input', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand([], { cwd })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('<spec>')
    expect(run.stdout).toBe('')
  }),
)

it.effect('an unknown option exits 2 with usage on stderr', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['convert', '--formt', 'json'], { cwd })
    expect(run.code).toBe(2)
    expect(run.stdout).toBe('')
    expect(run.stderr).toContain('--formt')
  }),
)
