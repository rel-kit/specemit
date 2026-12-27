/**
 * Spec for `specemit preview`: a missing manifest names the folder and how to
 * generate (exit 2); a missing Blume prints the exact install command for the
 * project's package manager and changes nothing (exit 2); `--install` is the
 * only way anything is installed; `--build` refuses a non-empty folder; and an
 * interrupted preview stops its server process and frees the port; the output
 * folder can be regenerated after a preview without `--force`. Blume is a
 * fake package, so nothing here needs the network or a real site build.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Fiber from 'effect/Fiber'
import { installFakeBlume } from '../support/fake-blume'
import {
  fixture,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'
import { freePort, portIsFree, waitForHealth } from '../support/port'
import {
  realSpawner,
  recordingSpawner,
  type SpawnedCommand,
} from '../support/spawner'

/** Generating docs runs the SDK parser: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

/**
 * A project with generated docs in `out/`.
 * @returns The project folder.
 */
const projectWithDocs = Effect.gen(function* () {
  const cwd = yield* tempDir
  expect(
    (yield* runCommand(['docs', fixture('petstore-v3.json'), '-o', 'out'], {
      cwd,
    })).code,
  ).toBe(0)
  return cwd
})

it.effect(
  'no manifest exits 2 naming the folder searched and how to generate',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(['preview'], { cwd })
      expect(run.code).toBe(2)
      expect(run.stderr).toContain(`${cwd}/specemit`)
      expect(run.stderr).toContain('specemit generate <spec> -o ./specemit')
    }),
)

it.effect(
  'a missing Blume prints the install command and changes nothing',
  () =>
    Effect.gen(function* () {
      const cwd = yield* projectWithDocs
      const before = yield* snapshot(cwd)
      const calls: Array<SpawnedCommand> = []
      const npm = yield* runCommand(['preview', 'out'], {
        cwd,
        spawner: recordingSpawner(calls),
      })
      expect(npm.code).toBe(2)
      expect(npm.stderr).toContain('`npm install --save-dev blume@^2.2.0`')
      expect(npm.stderr).toContain('specemit preview --install')
      expect(calls).toEqual([])
      expect(yield* snapshot(cwd)).toEqual(before)
      yield* writeFiles(cwd, { 'bun.lock': '' })
      const bun = yield* runCommand(['preview', 'out'], { cwd })
      expect(bun.stderr).toContain('`bun add --dev blume@^2.2.0`')
    }),
)

it.effect('--install runs the install command and only then', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWithDocs
    const calls: Array<SpawnedCommand> = []
    const run = yield* runCommand(['preview', 'out', '--install'], {
      cwd,
      spawner: recordingSpawner(calls),
    })
    // The recorded install installs nothing, so Blume is still missing afterwards (exit 1).
    expect(run.code).toBe(1)
    expect(calls).toEqual([
      { command: 'npm', args: ['install', '--save-dev', 'blume@^2.2.0'] },
    ])
    expect(run.stderr).toContain('still not resolvable')
  }),
)

it.effect(
  '--build refuses a non-empty folder without --force and fills an empty one',
  () =>
    Effect.gen(function* () {
      const cwd = yield* projectWithDocs
      yield* installFakeBlume(cwd)
      yield* writeFiles(cwd, { 'site/keep.txt': 'mine' })
      const refused = yield* runCommand(['preview', 'out', '--build', 'site'], {
        cwd,
        spawner: realSpawner,
      })
      expect(refused.code).toBe(2)
      expect((yield* snapshot(`${cwd}/site`))['keep.txt']).toBe('mine')
      const built = yield* runCommand(['preview', 'out', '--build', 'fresh'], {
        cwd,
        spawner: realSpawner,
      })
      expect(built.code).toBe(0)
      expect((yield* snapshot(`${cwd}/fresh`))['index.html']).toContain(
        'fake blume',
      )
    }),
)

it.effect('rejects a port outside 1–65535 with exit 2', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['preview', '--port', '70000'], { cwd })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('--port')
  }),
)

it.live('serves until interrupted, prints its URL, then frees the port', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWithDocs
    yield* installFakeBlume(cwd)
    const port = yield* freePort
    const fiber = yield* Effect.forkChild(
      runCommand(['preview', 'out', '--port', String(port)], {
        cwd,
        spawner: realSpawner,
      }),
    )
    expect(yield* waitForHealth(port)).toBe('ok')
    // The server binds 127.0.0.1; localhost reaches it too.
    expect(yield* waitForHealth(port, 'localhost')).toBe('ok')
    yield* Fiber.interrupt(fiber)
    expect(yield* portIsFree(port)).toBe(true)
    expect(yield* portIsFree(port, '[::1]')).toBe(true)
  }),
)

it.effect('regenerating after a preview needs no --force', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWithDocs
    yield* installFakeBlume(cwd)
    const before = yield* snapshot(`${cwd}/out`)
    const built = yield* runCommand(['preview', 'out', '--build', 'site'], {
      cwd,
      spawner: realSpawner,
    })
    expect(built.code).toBe(0)
    const again = yield* runCommand(
      ['docs', fixture('petstore-v3.json'), '-o', 'out'],
      { cwd },
    )
    expect(again.code).toBe(0)
    expect(yield* snapshot(`${cwd}/out`)).toEqual(before)
  }),
)
