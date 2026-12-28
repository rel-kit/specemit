/**
 * Spec for how `specemit preview --build --force` tells its own earlier build
 * from the user's files: by the record of what it wrote, not by a file name.
 * Also covers a build that stopped midway, a destination that is a link, and
 * how an output folder on another Windows drive is shown.
 */
import * as NodePath from '@effect/platform-node/NodePath'
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Path from 'effect/Path'
import { lstat, mkdir, rm, symlink } from 'node:fs/promises'
import { projectPath } from '../../src/preview/preview.paths'
import { fakeViewer, fakeViewerPage } from '../support/fake-viewer'
import { runCommand, snapshot, tempDir, writeFiles } from '../support/harness'
import { projectWith } from '../support/preview-site'

/** Generating targets runs the real generators: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

/**
 * A project whose preview was built into `site/`.
 * @returns The project folder and a function that builds again with `--force`.
 */
const builtProject = Effect.gen(function* () {
  const cwd = yield* projectWith('openapi')
  const viewer = yield* fakeViewer
  const build = (folder: string) =>
    runCommand(['preview', 'out', '--build', folder, '--force'], {
      cwd,
      viewer,
    })
  expect((yield* build('site')).code).toBe(0)
  return { cwd, build }
})

it.effect('--force keeps files added to an earlier build', () =>
  Effect.gen(function* () {
    const { cwd, build } = yield* builtProject
    for (const added of ['CNAME', '.git/HEAD', 'assets/mine.js']) {
      yield* writeFiles(cwd, { [`site/${added}`]: 'mine' })
      const before = yield* snapshot(`${cwd}/site`)
      const run = yield* build('site')
      expect(run.code).toBe(2)
      expect(run.stderr).toContain(`such as ${added}`)
      expect(yield* snapshot(`${cwd}/site`)).toEqual(before)
      yield* Effect.promise(() => rm(`${cwd}/site/${added}`))
    }
    yield* writeFiles(cwd, { 'site/.DS_Store': '' })
    expect((yield* build('site')).code).toBe(0)
  }),
)

it.effect('--force keeps a folder whose files only look like a build', () =>
  Effect.gen(function* () {
    const { cwd, build } = yield* builtProject
    const record = { generator: 'specemit preview', files: ['../out/x'] }
    for (const files of [
      { 'mine/preview-data.json': '{}' },
      { 'mine/preview-files.json': '{"files":["preview-files.json"]}' },
      { 'mine/preview-files.json': JSON.stringify(record) },
    ]) {
      yield* writeFiles(cwd, files)
      const before = yield* snapshot(`${cwd}/mine`)
      expect((yield* build('mine')).code).toBe(2)
      expect(yield* snapshot(`${cwd}/mine`)).toEqual(before)
    }
  }),
)

it.effect('--force replaces a build that stopped midway', () =>
  Effect.gen(function* () {
    const { cwd, build } = yield* builtProject
    yield* Effect.promise(() => rm(`${cwd}/site/index.html`))
    yield* Effect.promise(() => rm(`${cwd}/site/preview-data.json`))
    expect((yield* build('site')).code).toBe(0)
    const site = yield* snapshot(`${cwd}/site`)
    expect(site['index.html']).toBe(fakeViewerPage)
  }),
)

it.effect('a destination that is a link stays one', () =>
  Effect.gen(function* () {
    const { cwd, build } = yield* builtProject
    const elsewhere = yield* tempDir
    yield* Effect.promise(() => mkdir(`${elsewhere}/www`))
    yield* Effect.promise(() => symlink(`${elsewhere}/www`, `${cwd}/link`))
    for (let run = 0; run < 2; run++)
      expect((yield* build('link')).code).toBe(0)
    const link = yield* Effect.promise(() => lstat(`${cwd}/link`))
    expect(link.isSymbolicLink()).toBe(true)
    expect(yield* snapshot(`${elsewhere}/www`)).toHaveProperty(['index.html'])
    // A linked folder inside the site would lead a delete to other files.
    yield* writeFiles(elsewhere, { 'other/app.js': 'mine' })
    yield* Effect.promise(() => rm(`${cwd}/site/assets`, { recursive: true }))
    yield* Effect.promise(() =>
      symlink(`${elsewhere}/other`, `${cwd}/site/assets`),
    )
    expect((yield* build('site')).code).toBe(2)
    expect(yield* snapshot(`${elsewhere}/other`)).toEqual({ 'app.js': 'mine' })
  }),
)

it.effect('an output folder on another drive is shown by its name', () =>
  Effect.gen(function* () {
    const path = yield* Path.Path
    const shown = (outDir: string) => projectPath(path, 'C:\\work\\api', outDir)
    expect(shown('D:\\me\\generated')).toBe('generated')
    expect(shown('D:\\')).toBe('.')
    expect(shown('C:\\work\\api\\out')).toBe('./out')
    expect(shown('C:\\work\\out')).toBe('../out')
    expect(shown('C:\\work\\api')).toBe('.')
  }).pipe(Effect.provide(NodePath.layerWin32)),
)
