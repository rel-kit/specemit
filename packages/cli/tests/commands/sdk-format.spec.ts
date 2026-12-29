/**
 * Spec for the `sdk` target's `--format` and `--verify`. The default is the
 * built-in Prettier, which starts no process (see `formatting.spec.ts` for
 * what it writes). `--format biome` runs the user's `biome` command over the
 * planned files, here through a recording spawner, and a `biome` that is not
 * installed is named with its install command. `--verify` type-checks the
 * fetch SDK, as formatted, with the real TypeScript compiler.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  fixture,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'
import {
  missingCommandSpawner,
  realSpawner,
  recordingSpawner,
  type SpawnedCommand,
} from '../support/spawner'
import { axiosTypes, typecheck } from '../support/typecheck'

/** These specs run real generators (and sometimes `tsc`), so the limit is explicit and generous: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

const petstore = fixture('petstore-v3.json')

it.effect(
  '--verify type-checks the fetch SDK with the real compiler',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['sdk', petstore, '--verify', '-o', 'out'],
        {
          cwd,
          spawner: realSpawner,
        },
      )
      expect(run.code).toBe(0)
    }),
  240_000,
)

it.effect(
  'the built-in Prettier is the default and starts no process',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const calls: Array<SpawnedCommand> = []
      const run = yield* runCommand(['sdk', petstore, '-o', 'out'], {
        cwd,
        spawner: recordingSpawner(calls),
      })
      expect(run.code).toBe(0)
      expect(calls).toEqual([])
      const manifest = JSON.parse(
        (yield* snapshot(`${cwd}/out`))['specemit.manifest.json'] ?? '{}',
      )
      expect(manifest.targets.sdk.options.format).toBe('prettier')
    }),
  120_000,
)

it.effect(
  '--format biome runs the biome command over the planned files',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const calls: Array<SpawnedCommand> = []
      const run = yield* runCommand(
        ['sdk', petstore, '--format', 'biome', '-o', 'out'],
        { cwd, spawner: recordingSpawner(calls) },
      )
      expect(run.code).toBe(0)
      expect(calls.map((call) => call.command)).toEqual(['biome'])
      expect(calls[0]?.args).toContain('--write')
      const manifest = JSON.parse(
        (yield* snapshot(`${cwd}/out`))['specemit.manifest.json'] ?? '{}',
      )
      expect(manifest.targets.sdk.options.format).toBe('biome')
    }),
  120_000,
)

it.effect(
  'a failing formatter fails the run with exit 1 and writes nothing',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['sdk', petstore, '--format', 'biome', '-o', 'out'],
        { cwd, spawner: recordingSpawner([], 2) },
      )
      expect(run.code).toBe(1)
      expect(run.stderr).toMatch(/sdk target failed during format/)
      expect(yield* snapshot(`${cwd}/out`)).toEqual({})
    }),
  120_000,
)

it.effect(
  'a missing biome fails with exit 1 naming it and how to install it',
  () =>
    Effect.gen(function* () {
      const [formatter, name, install] = [
        'biome',
        'Biome',
        'npm install --save-dev @biomejs/biome',
      ] as const
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['sdk', petstore, '--format', formatter, '-o', 'out'],
        { cwd, spawner: missingCommandSpawner },
      )
      expect(run.code).toBe(1)
      expect(run.stderr).toContain(
        `error: The sdk target failed during format: --format ${formatter} needs ${name}, but the \`${formatter}\` command was not found. Install it with \`${install}\` and run specemit through npx or a package script (they put node_modules/.bin on PATH), or drop --format.\n`,
      )
      expect(yield* snapshot(`${cwd}/out`)).toEqual({})
    }),
  120_000,
)
