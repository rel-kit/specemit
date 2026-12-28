/**
 * Spec for what `specemit preview` refuses and how it says so: no manifest, a
 * bad or busy port, a manifest that names files outside the output, output
 * without a view, documentation of an older version, a CLI installed without
 * its viewer, and output that links to files elsewhere.
 * `preview-build.spec.ts` covers `--build`.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { rm, symlink } from 'node:fs/promises'
import { fakeViewer } from '../support/fake-viewer'
import { readText, runCommand, tempDir, writeFiles } from '../support/harness'
import { blockPort, freePort } from '../support/port'
import { projectWith } from '../support/preview-site'

/** Generating targets runs the real generators: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

it.effect('no manifest exits 2 naming the folder and how to generate', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['preview'], { cwd })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain(`${cwd}/specemit`)
    expect(run.stderr).toContain('specemit generate <spec> -o ./specemit')
  }),
)

it.effect('a port outside 0–65535 exits 2', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['preview', '--port', '70000'], { cwd })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('--port')
  }),
)

it.live('a busy port is reported instead of serving somewhere else', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('openapi')
    const viewer = yield* fakeViewer
    const port = yield* freePort
    yield* blockPort(port)
    const run = yield* runCommand(['preview', 'out', '--port', String(port)], {
      cwd,
      viewer,
    })
    expect(run.code).toBe(1)
    expect(run.stderr).toContain(`port ${port} is already in use`)
    expect(run.stdout).not.toContain('http://localhost')
  }).pipe(Effect.scoped),
)

it.effect('output without a view exits 2 naming what is there', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('sdk')
    const viewer = yield* fakeViewer
    const run = yield* runCommand(['preview', 'out'], { cwd, viewer })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('holds only sdk')
  }),
)

it.effect('docs without reference/ ask to be regenerated', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('docs')
    const viewer = yield* fakeViewer
    yield* Effect.promise(() =>
      rm(`${cwd}/out/docs/reference`, { recursive: true }),
    )
    const run = yield* runCommand(['preview', 'out'], { cwd, viewer })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('Regenerate with `specemit generate`')
  }),
)

it.effect('a missing viewer exits 1 and says how to get it', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('openapi')
    const run = yield* runCommand(['preview', 'out'], {
      cwd,
      viewer: `${cwd}/nowhere`,
    })
    expect(run.code).toBe(1)
    expect(run.stderr).toContain('Reinstall specemit')
  }),
)

it.effect('output that links to a file outside its folder exits 2', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('docs')
    const viewer = yield* fakeViewer
    const page = `${cwd}/out/docs/reference/leak.mdx`
    yield* writeFiles(cwd, { 'secret.txt': 'secret' })
    const build = ['preview', 'out', '--build', 'site']
    yield* Effect.promise(() => symlink(`${cwd}/secret.txt`, page))
    const run = yield* runCommand(build, { cwd, viewer })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('leak.mdx links to a file outside ./out')
    // A link that stays inside the output folder is fine.
    yield* Effect.promise(() => rm(page))
    yield* Effect.promise(() => symlink('index.mdx', page))
    expect((yield* runCommand(build, { cwd, viewer })).code).toBe(0)
  }),
)

it.effect('a listed file that links outside the output exits 2', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('openapi')
    const viewer = yield* fakeViewer
    const file = `${cwd}/out/openapi/openapi.yaml`
    yield* writeFiles(cwd, { 'secret.txt': 'secret' })
    yield* Effect.promise(() => rm(file))
    yield* Effect.promise(() => symlink(`${cwd}/secret.txt`, file))
    const run = yield* runCommand(['preview', 'out', '--build', 'site'], {
      cwd,
      viewer,
    })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('openapi.yaml links to a file outside ./out')
  }),
)

it.effect('a manifest that names a file outside its folder exits 2', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWith('openapi')
    const viewer = yield* fakeViewer
    const file = `${cwd}/out/specemit.manifest.json`
    const manifest = JSON.parse(yield* readText(file))
    yield* writeFiles(cwd, { 'secret.txt': 'secret' })
    for (const path of ['../../secret.txt', `${cwd}/secret.txt`]) {
      manifest.targets.openapi.files = [{ path, sha256: '' }]
      yield* writeFiles(cwd, {
        'out/specemit.manifest.json': JSON.stringify(manifest),
      })
      const run = yield* runCommand(['preview', 'out', '--build', 'site'], {
        cwd,
        viewer,
      })
      expect(run.code).toBe(2)
      expect(run.stderr).toContain('a file path inside its target folder')
    }
  }),
)
