/**
 * Spec for what `specemit preview --build` replaces: the files of an earlier
 * build, only with `--force`; never other files (`preview-owned.spec.ts` has
 * more of those), the project or its output, however the path is written; and
 * nothing at all when a generated file is missing.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { rm, symlink } from 'node:fs/promises'
import { basename, dirname } from 'node:path'
import { fakeViewer, fakeViewerPage } from '../support/fake-viewer'
import { runCommand, snapshot, tempDir, writeFiles } from '../support/harness'
import { listInRecord, projectWith } from '../support/preview-site'

/** Generating targets runs the real generators: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

it.effect('--build replaces an earlier build only with --force', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('openapi')
    const viewer = yield* fakeViewer
    const build = ['preview', 'out', '--build', 'site']
    expect((yield* runCommand(build, { cwd, viewer })).code).toBe(0)
    // A file of the earlier build that the next one no longer writes.
    yield* listInRecord(`${cwd}/site`, 'old.txt')
    const before = yield* snapshot(`${cwd}/site`)
    const refused = yield* runCommand(build, { cwd, viewer })
    expect(refused.code).toBe(2)
    expect(refused.stderr).toContain('pass --force')
    expect(yield* snapshot(`${cwd}/site`)).toEqual(before)
    const forced = yield* runCommand([...build, '--force'], { cwd, viewer })
    expect(forced.code).toBe(0)
    const site = yield* snapshot(`${cwd}/site`)
    expect(site['index.html']).toBe(fakeViewerPage)
    expect(site).not.toHaveProperty(['old.txt'])
  }),
)

it.effect('--build never replaces files it did not build, even forced', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('openapi')
    const viewer = yield* fakeViewer
    yield* writeFiles(cwd, { 'src/index.html': 'mine' })
    const build = ['preview', 'out', '--build', 'src']
    for (const args of [build, [...build, '--force']]) {
      const run = yield* runCommand(args, { cwd, viewer })
      expect(run.code).toBe(2)
      expect(run.stderr).toContain('did not build')
    }
    expect(yield* snapshot(`${cwd}/src`)).toEqual({ 'index.html': 'mine' })
  }),
)

it.effect('--build never replaces the project or its output, even forced', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('openapi')
    const viewer = yield* fakeViewer
    const before = yield* snapshot(cwd)
    for (const folder of ['.', '..', 'out', 'out/openapi']) {
      const run = yield* runCommand(
        ['preview', 'out', '--build', folder, '--force'],
        { cwd, viewer },
      )
      expect([folder, run.code]).toEqual([folder, 2])
    }
    expect(yield* snapshot(cwd)).toEqual(before)
  }),
)

it.effect('--build recognizes the project behind a link or other case', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('openapi')
    const viewer = yield* fakeViewer
    const links = yield* tempDir
    yield* Effect.promise(() => symlink(dirname(cwd), `${links}/parent`))
    yield* Effect.promise(() => symlink(`${cwd}/out`, `${links}/out`))
    const before = yield* snapshot(cwd)
    for (const folder of [
      `${links}/parent/${basename(cwd)}`,
      `${links}/out/openapi`,
      `../${basename(cwd).toUpperCase()}`,
      'OUT/site',
    ]) {
      const run = yield* runCommand(
        ['preview', 'out', '--build', folder, '--force'],
        { cwd, viewer },
      )
      expect([folder, run.code]).toEqual([folder, 2])
    }
    expect(yield* snapshot(cwd)).toEqual(before)
  }),
)

it.effect('--build never replaces a file, even forced', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('openapi')
    const viewer = yield* fakeViewer
    yield* writeFiles(cwd, { 'notes.txt': 'mine' })
    const build = ['preview', 'out', '--build', 'notes.txt']
    for (const args of [build, [...build, '--force']]) {
      const run = yield* runCommand(args, { cwd, viewer })
      expect(run.code).toBe(2)
      expect(run.stderr).toContain('is a file')
    }
    expect((yield* snapshot(cwd))['notes.txt']).toBe('mine')
  }),
)

it.effect('--build keeps the previous site when a file is missing', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('openapi')
    const viewer = yield* fakeViewer
    const build = ['preview', 'out', '--build', 'site', '--force']
    expect((yield* runCommand(build, { cwd, viewer })).code).toBe(0)
    const before = yield* snapshot(`${cwd}/site`)
    yield* Effect.promise(() => rm(`${cwd}/out/openapi/openapi.yaml`))
    const run = yield* runCommand(build, { cwd, viewer })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('openapi.yaml cannot be read')
    expect(yield* snapshot(`${cwd}/site`)).toEqual(before)
  }),
)
