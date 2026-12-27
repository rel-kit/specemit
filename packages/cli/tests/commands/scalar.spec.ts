/**
 * Spec for `specemit scalar`: the static file set of the offline Scalar
 * reference, that `--no-server` omits `server.ts` and nothing else, that the
 * `scalar.server` config key sets the default, and that `--verify` runs the
 * real TypeScript compiler over the output.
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
import { realSpawner } from '../support/spawner'

/** These specs run real generators (and sometimes `tsc`), so the limit is explicit and generous: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

const petstore = fixture('petstore-v3.json')

/** The generator's static Scalar file set. */
const staticFiles = [
  'README.md',
  'SCALAR-LICENSE.txt',
  'compatibility-report.json',
  'index.html',
  'manifest.json',
  'openapi.json',
  'package.json',
  'scalar.js',
  'tsconfig.json',
  'viewer.js',
]

/** Paths under `scalar/`, without the folder prefix. */
const scalarPaths = (files: Readonly<Record<string, string>>) =>
  Object.keys(files)
    .filter((path) => path.startsWith('scalar/'))
    .map((path) => path.slice(7))
    .sort()

it.effect('writes the Scalar viewer files with server.ts', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['scalar', petstore, '-o', 'out'], { cwd })
    expect(run.code).toBe(0)
    const files = yield* snapshot(`${cwd}/out`)
    expect(scalarPaths(files)).toEqual([...staticFiles, 'server.ts'].sort())
    expect(JSON.parse(files['scalar/openapi.json'] ?? '{}').openapi).toMatch(
      /^3\.1/,
    )
    const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
    expect(manifest.targets.scalar.options).toEqual({ server: true })
  }),
)

it.effect('--no-server omits server.ts and keeps every other file', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['scalar', petstore, '--no-server', '-o', 'out'],
      { cwd },
    )
    expect(run.code).toBe(0)
    const files = yield* snapshot(`${cwd}/out`)
    expect(scalarPaths(files)).toEqual(staticFiles)
    const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
    expect(manifest.targets.scalar.options).toEqual({ server: false })
  }),
)

it.effect('takes the server default from the config', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, {
      'specemit.config.json': JSON.stringify({
        input: petstore,
        out: 'gen',
        scalar: { server: false },
      }),
    })
    const run = yield* runCommand(['scalar'], { cwd })
    expect(run.code).toBe(0)
    expect(scalarPaths(yield* snapshot(`${cwd}/gen`))).not.toContain(
      'server.ts',
    )
  }),
)

it.effect(
  '--verify type-checks the output with the real compiler',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['scalar', petstore, '--verify', '-o', 'out'],
        {
          cwd,
          spawner: realSpawner,
        },
      )
      expect(run.code).toBe(0)
      expect(scalarPaths(yield* snapshot(`${cwd}/out`))).toContain('server.ts')
    }),
  240_000,
)
