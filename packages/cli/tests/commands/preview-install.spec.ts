/**
 * Spec for `specemit preview --install` in one run: the install command puts
 * Blume into `node_modules`, the lookup after it finds Blume and the preview
 * serves, without a second `preview`. One case drives the command tree in
 * process; the other runs `src/bin.ts` under Bun, whose module resolution keeps
 * a failed lookup for the rest of the process. In both, the install is a fake
 * that writes the fake Blume package, so nothing needs the network.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Fiber from 'effect/Fiber'
import * as Layer from 'effect/Layer'
import * as ChildProcess from 'effect/process/ChildProcess'
import * as ChildProcessSpawner from 'effect/process/ChildProcessSpawner'
import { chmodSync } from 'node:fs'
import { bunCli, stopChild } from '../support/bun-cli'
import { fakeBlumeFiles, installFakeBlume } from '../support/fake-blume'
import { fixture, runCommand, tempDir, writeFiles } from '../support/harness'
import { freePort, portIsFree, waitForHealth } from '../support/port'
import { finishedHandle, realSpawner } from '../support/spawner'

/** Generating docs runs the SDK parser: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

/**
 * A project with generated docs in `out/` and no Blume.
 * @returns The project folder.
 */
const projectWithDocs = Effect.gen(function* () {
  const cwd = yield* tempDir
  const run = yield* runCommand(
    ['docs', fixture('petstore-v3.json'), '-o', 'out'],
    { cwd },
  )
  expect(run.code).toBe(0)
  return cwd
})

/**
 * A spawner whose `npm install` writes the fake Blume into the project; every
 * other command runs for real.
 * @param cwd - The project folder.
 * @returns The spawner Layer.
 */
const installingSpawner = (cwd: string) =>
  Layer.effect(
    ChildProcessSpawner.ChildProcessSpawner,
    Effect.gen(function* () {
      const real = yield* ChildProcessSpawner.ChildProcessSpawner
      return ChildProcessSpawner.make((command) =>
        ChildProcess.isStandardCommand(command) && command.command === 'npm'
          ? Effect.as(Effect.orDie(installFakeBlume(cwd)), finishedHandle(0))
          : real.spawn(command),
      )
    }),
  ).pipe(Layer.provide(realSpawner))

/**
 * A fake `npm` executable in `<cwd>/fake-bin` that writes the fake Blume.
 * @param cwd - The project folder.
 * @returns The folder to put first on `PATH`.
 */
const fakeNpm = (cwd: string) =>
  Effect.gen(function* () {
    const script = `#!/usr/bin/env node
const { mkdirSync, writeFileSync } = require('node:fs')
const { dirname } = require('node:path')
for (const [file, content] of Object.entries(${JSON.stringify(fakeBlumeFiles)})) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content)
}
`
    yield* writeFiles(cwd, { 'fake-bin/npm': script })
    chmodSync(`${cwd}/fake-bin/npm`, 0o755)
    return `${cwd}/fake-bin`
  })

it.live('installs Blume and serves in the same run (in process)', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWithDocs
    const port = yield* freePort
    const fiber = yield* Effect.forkChild(
      runCommand(['preview', 'out', '--install', '--port', String(port)], {
        cwd,
        spawner: installingSpawner(cwd),
      }),
    )
    expect(yield* waitForHealth(port)).toBe('ok')
    yield* Fiber.interrupt(fiber)
    expect(yield* portIsFree(port)).toBe(true)
  }),
)

it.live('installs Blume and serves in the same run under Bun', () =>
  Effect.gen(function* () {
    const cwd = yield* projectWithDocs
    const port = yield* freePort
    const prefix = yield* fakeNpm(cwd)
    const run = yield* bunCli(
      cwd,
      ['preview', 'out', '--install', '--port', String(port)],
      prefix,
    )
    const health = yield* waitForHealth(port).pipe(
      Effect.timeout('60 seconds'),
      Effect.option,
    )
    expect({ health, stderr: run.stderr.join('') }).toMatchObject({
      health: { _tag: 'Some', value: 'ok' },
    })
    // The printed URL is the address that answers.
    expect(run.stdout.join('')).toContain(`Preview: http://localhost:${port}\n`)
    expect(yield* waitForHealth(port, 'localhost')).toBe('ok')
    yield* stopChild(run.child)
    expect(yield* portIsFree(port)).toBe(true)
  }).pipe(Effect.scoped),
)
