/**
 * Spec for `OutputWriter` restoring generated files through `specemit
 * convert`: an owned file edited or deleted on disk is reported as changed
 * (also by `--dry-run`, which still writes nothing) and rewritten, after which
 * a repeat run writes nothing and leaves identical bytes; `--force` writes
 * around an unowned file without adding it to the manifest.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { rmSync } from 'node:fs'
import {
  fixture,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'

/** Arguments converting the petstore fixture into `out/` as JSON. */
const convert = (...extra: ReadonlyArray<string>) => [
  'convert',
  fixture('petstore-v3.json'),
  '-o',
  'out',
  '--format',
  'json',
  ...extra,
]

/**
 * A folder converted once, then damaged by `damage`.
 * @param damage - What happens to the generated folder after the first run.
 * @returns The working folder and the folder's bytes after the first run.
 */
const damaged = (damage: (cwd: string) => Effect.Effect<void>) =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    expect((yield* runCommand(convert(), { cwd })).code).toBe(0)
    const pristine = yield* snapshot(`${cwd}/out`)
    yield* damage(cwd)
    return { cwd, pristine }
  })

/**
 * Dry-run, then run, and check both report the file as changed and only the real run restores it.
 * @param cwd - Working folder.
 * @param pristine - Bytes the folder had after the first run.
 * @returns A lazy check.
 */
const restores = (cwd: string, pristine: Readonly<Record<string, string>>) =>
  Effect.gen(function* () {
    const before = yield* snapshot(`${cwd}/out`)
    const dry = yield* runCommand(convert('--dry-run'), { cwd })
    expect(dry.code).toBe(0)
    expect(dry.stdout).toContain('  ~ openapi/openapi.json\n')
    expect(yield* snapshot(`${cwd}/out`)).toEqual(before)
    const run = yield* runCommand(convert('--json'), { cwd, json: true })
    expect(run.code).toBe(0)
    expect(JSON.parse(run.stdout).result).toMatchObject({
      written: true,
      targets: [{ changed: ['openapi.json'], created: [], deleted: [] }],
    })
    expect(yield* snapshot(`${cwd}/out`)).toEqual(pristine)
    const again = yield* runCommand(convert('--json'), { cwd, json: true })
    expect(JSON.parse(again.stdout).result).toMatchObject({
      written: false,
      targets: [{ changed: [], created: [], deleted: [], unchanged: 1 }],
    })
    expect(yield* snapshot(`${cwd}/out`)).toEqual(pristine)
  })

it.effect('restores an owned file edited on disk', () =>
  Effect.gen(function* () {
    const { cwd, pristine } = yield* damaged((cwd) =>
      Effect.orDie(writeFiles(cwd, { 'out/openapi/openapi.json': '{}' })),
    )
    yield* restores(cwd, pristine)
  }),
)

it.effect('restores an owned file deleted on disk', () =>
  Effect.gen(function* () {
    const { cwd, pristine } = yield* damaged((cwd) =>
      Effect.sync(() => rmSync(`${cwd}/out/openapi/openapi.json`)),
    )
    yield* restores(cwd, pristine)
  }),
)

it.effect('--force writes around an unowned file without adopting it', () =>
  Effect.gen(function* () {
    const { cwd } = yield* damaged((cwd) =>
      Effect.orDie(writeFiles(cwd, { 'out/openapi/notes.md': 'mine' })),
    )
    expect((yield* runCommand(convert('--force'), { cwd })).code).toBe(0)
    const files = yield* snapshot(`${cwd}/out`)
    expect(files['openapi/notes.md']).toBe('mine')
    expect(files['specemit.manifest.json']).not.toContain('notes.md')
    // Still unowned: the next run without --force stops again.
    expect((yield* runCommand(convert(), { cwd })).code).toBe(2)
  }),
)
