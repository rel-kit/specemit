/**
 * Spec for `specemit sdk`: the petstore v3 SDK for the fetch and axios
 * clients, `--tests`, option precedence (flag → config →
 * default), allowed values, and that the generated output type-checks with
 * `tsc --noEmit`. `sdk-format.spec.ts` covers `--format` and `--verify`.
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
  realSpawner,
  recordingSpawner,
  type SpawnedCommand,
} from '../support/spawner'
import { axiosTypes, typecheck } from '../support/typecheck'

/** These specs run real generators (and sometimes `tsc`), so the limit is explicit and generous: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

const petstore = fixture('petstore-v3.json')

/** Files of the `sdk/` folder with the folder prefix removed. */
const sdkFiles = (files: Readonly<Record<string, string>>) =>
  Object.fromEntries(
    Object.entries(files)
      .filter(([path]) => path.startsWith('sdk/'))
      .map(([path, content]) => [path.slice(4), content]),
  )

it.effect('generates the fetch SDK with a derived package name', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['sdk', petstore, '-o', 'out'], { cwd })
    expect(run.code).toBe(0)
    const files = yield* snapshot(`${cwd}/out`)
    const sdk = sdkFiles(files)
    expect(Object.keys(sdk)).toEqual(
      expect.arrayContaining(['index.ts', 'client.ts', 'package.json']),
    )
    expect(JSON.parse(sdk['package.json'] ?? '{}').name).toBe(
      'swagger-petstore-openapi-3-0-sdk',
    )
    const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
    expect(manifest.targets.sdk.options).toEqual({
      client: 'fetch',
      language: 'typescript',
      packageName: 'swagger-petstore-openapi-3-0-sdk',
      tests: false,
      format: 'prettier',
    })
    expect(Object.keys(files).some((path) => path.startsWith('sdk/sdk/'))).toBe(
      false,
    )
  }),
)

it.effect(
  'the fetch SDK type-checks with tsc --noEmit',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* runCommand(['sdk', petstore, '-o', 'out'], { cwd })
      yield* typecheck(sdkFiles(yield* snapshot(`${cwd}/out`)))
    }),
  240_000,
)

it.effect(
  'the axios SDK with --tests uses axios and includes tests',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['sdk', petstore, '--client', 'axios', '--tests', '-o', 'out'],
        { cwd },
      )
      expect(run.code).toBe(0)
      const sdk = sdkFiles(yield* snapshot(`${cwd}/out`))
      expect(sdk['core/request.ts']).toContain("from 'axios'")
      expect(
        Object.keys(sdk).some((path) => /\.test\.ts$|^tests?\//.test(path)),
      ).toBe(true)
      yield* typecheck(sdk, { 'axios.d.ts': axiosTypes })
    }),
  240_000,
)

it.effect('lets the flag override the config and applies a package name', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, {
      'specemit.config.json': JSON.stringify({
        input: petstore,
        out: 'gen',
        sdk: { client: 'axios', packageName: 'from-config' },
      }),
    })
    const fromConfig = yield* runCommand(['sdk', '--json'], { cwd, json: true })
    expect(JSON.parse(fromConfig.stdout).result.targets[0].summary.client).toBe(
      'axios',
    )
    const overridden = yield* runCommand(
      ['sdk', '--client', 'fetch', '--package-name', 'from-flag', '--json'],
      { cwd, json: true },
    )
    expect(JSON.parse(overridden.stdout).result.targets[0].summary.client).toBe(
      'fetch',
    )
    const manifest = JSON.parse(
      (yield* snapshot(`${cwd}/gen`))['specemit.manifest.json'] ?? '{}',
    )
    expect(manifest.targets.sdk.options.packageName).toBe('from-flag')
  }),
)

it.effect('rejects a client outside the allowed set with exit 2', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['sdk', petstore, '--client', 'ky'], { cwd })
    expect(run.code).toBe(2)
    expect(run.stderr).toMatch(/axios/)
    expect(yield* snapshot(`${cwd}/specemit`)).toEqual({})
  }),
)
