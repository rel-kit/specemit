/**
 * Spec for the install at the end of the monorepo setup: it runs only on a
 * yes, after every file is written, and a failure keeps the files and exits 1
 * with the command to run again.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { snapshot } from '../support/harness'
import { init, installSpawner, plainMonorepo } from '../support/setup'
import type { RecordedInstall } from '../support/setup.types'
import { missingCommandSpawner } from '../support/spawner'

vi.setConfig({ testTimeout: 120_000 })

it.effect('a yes installs at the root after the files are written', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const installs: Array<RecordedInstall> = []
    const run = yield* init(
      cwd,
      { install: [true], apps: [['apps/web']] },
      [],
      {
        spawner: installSpawner(cwd, installs),
      },
    )
    expect(run.code).toBe(0)
    expect(installs).toHaveLength(1)
    expect(installs[0]).toMatchObject({ command: 'bun install', cwd })
    // Nothing is written after the install starts.
    expect(installs[0]?.files).toEqual(Object.keys(yield* snapshot(cwd)))
    expect(run.stderr).not.toContain('Run `bun install`')
  }),
)

it.effect('a no installs nothing and shows the command', () =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const run = yield* init(cwd, { install: [false] })
    expect(run.code).toBe(0)
    expect(run.stderr).toContain('Run `bun install` to link the packages.')
  }),
)

it.effect.each([
  ['a failed install', 'exit code 7'],
  ['a missing command', 'not found'],
] as const)('%s keeps the files and exits 1', ([, reason]) =>
  Effect.gen(function* () {
    const cwd = yield* plainMonorepo()
    const spawner =
      reason === 'not found'
        ? missingCommandSpawner
        : installSpawner(cwd, [], 7)
    const run = yield* init(cwd, { install: [true] }, [], { spawner })
    expect(run.code).toBe(1)
    expect(run.stderr).toContain(reason)
    expect(run.stderr).toContain('run `bun install` again')
    const files = yield* snapshot(cwd)
    expect(files).toHaveProperty(['specemit.config.ts'])
    expect(files).toHaveProperty(['packages/petstore/package.json'])
  }),
)
