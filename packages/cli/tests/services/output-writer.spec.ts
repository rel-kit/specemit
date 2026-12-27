/**
 * Spec for `OutputWriter` through `specemit convert`: a first write, a repeat
 * run that changes nothing, removal of a file the target no longer produces,
 * an unowned file blocking the run (and `--force` overriding it), a first run
 * into a non-empty folder, other targets in the manifest being preserved, an
 * unknown manifest version, and `--dry-run` leaving the folder byte-identical.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  fixture,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'

/** Arguments converting the petstore fixture into `out/`. */
const convert = (...extra: ReadonlyArray<string>) => [
  'convert',
  fixture('petstore-v3.json'),
  '-o',
  'out',
  ...extra,
]

it.effect('a repeat run writes nothing and leaves identical bytes', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    expect((yield* runCommand(convert(), { cwd })).code).toBe(0)
    const first = yield* snapshot(`${cwd}/out`)
    const again = yield* runCommand(convert('--json'), { cwd, json: true })
    expect(again.code).toBe(0)
    expect(JSON.parse(again.stdout).result).toMatchObject({
      written: false,
      targets: [{ created: [], changed: [], deleted: [], unchanged: 2 }],
    })
    expect(yield* snapshot(`${cwd}/out`)).toEqual(first)
  }),
)

it.effect(
  'deletes an owned file the target no longer produces and drops it from the manifest',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      expect(
        (yield* runCommand(convert('--format', 'both'), { cwd })).code,
      ).toBe(0)
      const run = yield* runCommand(convert('--format', 'json'), { cwd })
      expect(run.code).toBe(0)
      const files = yield* snapshot(`${cwd}/out`)
      expect(Object.keys(files)).toEqual([
        'openapi/openapi.json',
        'specemit.manifest.json',
      ])
      expect(files['specemit.manifest.json']).not.toContain('openapi.yaml')
    }),
)

it.effect('an unowned file blocks the run with exit 2 unless --force', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    expect((yield* runCommand(convert(), { cwd })).code).toBe(0)
    yield* writeFiles(cwd, { 'out/openapi/notes.md': 'mine' })
    const before = yield* snapshot(`${cwd}/out`)
    const blocked = yield* runCommand(convert('--format', 'json'), { cwd })
    expect(blocked.code).toBe(2)
    expect(blocked.stderr).toContain('openapi/notes.md')
    expect(yield* snapshot(`${cwd}/out`)).toEqual(before)
    const forced = yield* runCommand(convert('--format', 'json', '--force'), {
      cwd,
    })
    expect(forced.code).toBe(0)
    expect((yield* snapshot(`${cwd}/out`))['openapi/notes.md']).toBe('mine')
  }),
)

it.effect(
  'a first run into a target folder that already has files stops with exit 2',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, { 'out/openapi/openapi.json': '{}' })
      const run = yield* runCommand(convert(), { cwd })
      expect(run.code).toBe(2)
      expect(yield* snapshot(`${cwd}/out`)).toEqual({
        'openapi/openapi.json': '{}',
      })
    }),
)

it.effect('keeps other targets recorded in the manifest', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    expect((yield* runCommand(convert(), { cwd })).code).toBe(0)
    const manifestPath = `${cwd}/out/specemit.manifest.json`
    const manifest = JSON.parse(
      (yield* snapshot(`${cwd}/out`))['specemit.manifest.json'] ?? '{}',
    )
    manifest.targets.sdk = {
      options: { client: 'fetch' },
      files: [{ path: 'index.ts', sha256: 'abc' }],
    }
    yield* writeFiles(cwd, {
      'out/specemit.manifest.json': JSON.stringify(manifest),
      'out/sdk/index.ts': 'x',
    })
    expect((yield* runCommand(convert('--format', 'yaml'), { cwd })).code).toBe(
      0,
    )
    const after = JSON.parse(
      (yield* snapshot(`${cwd}/out`))['specemit.manifest.json'] ?? '{}',
    )
    expect(after.targets.sdk).toEqual(manifest.targets.sdk)
    expect(Object.keys(after.targets)).toEqual(['openapi', 'sdk'])
    expect(manifestPath).toContain('specemit.manifest.json')
  }),
)

it.effect('rejects an unknown manifestVersion with exit 2', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, {
      'out/specemit.manifest.json': JSON.stringify({ manifestVersion: 99 }),
    })
    const run = yield* runCommand(convert(), { cwd })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('manifestVersion 99')
  }),
)

it.effect(
  '--dry-run prints the plan and leaves the folder byte-identical',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      expect(
        (yield* runCommand(convert('--format', 'json'), { cwd })).code,
      ).toBe(0)
      const before = yield* snapshot(`${cwd}/out`)
      const run = yield* runCommand(convert('--format', 'yaml', '--dry-run'), {
        cwd,
      })
      expect(run.code).toBe(0)
      expect(run.stdout).toContain('+ openapi/openapi.yaml')
      expect(run.stdout).toContain('- openapi/openapi.json')
      expect(yield* snapshot(`${cwd}/out`)).toEqual(before)
    }),
)
