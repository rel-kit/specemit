/**
 * Spec for the shared `--verify` option: off by default, no process is
 * spawned and no compiler package is resolved; on, the real verifier runs
 * (a `node` child process running `tsc`) for the SDK, Scalar and MCP
 * targets and its failure is exit 1 naming the target; and when TypeScript is
 * not resolvable the run fails with a message that carries the install command.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { fixture, runCommand, snapshot, tempDir } from '../support/harness'
import { withoutTypescript } from '../support/generators'
import { recordingSpawner, type SpawnedCommand } from '../support/spawner'

/** These specs run real generators (and sometimes `tsc`), so the limit is explicit and generous: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

const petstore = fixture('petstore-v3.json')

it.effect.each(['sdk', 'scalar', 'mcp'] as const)(
  '%s without --verify spawns no process',
  (target) =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const calls: Array<SpawnedCommand> = []
      const run = yield* runCommand([target, petstore, '-o', 'out'], {
        cwd,
        spawner: recordingSpawner(calls),
      })
      expect(run.code).toBe(0)
      expect(calls).toEqual([])
    }),
  120_000,
)

it.effect.each(['sdk', 'scalar', 'mcp'] as const)(
  '%s --verify runs the compiler once over the output',
  (target) =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const calls: Array<SpawnedCommand> = []
      const run = yield* runCommand(
        [target, petstore, '--verify', '-o', 'out'],
        {
          cwd,
          spawner: recordingSpawner(calls),
        },
      )
      expect(run.code).toBe(0)
      expect(calls.map((call) => call.command)).toEqual(['node'])
      expect(calls[0]?.args.join(' ')).toMatch(/tsc.* --noEmit/)
    }),
  120_000,
)

it.effect(
  'a compiler failure exits 1 naming the target and writes nothing',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['scalar', petstore, '--verify', '-o', 'out'],
        {
          cwd,
          spawner: recordingSpawner([], 2),
        },
      )
      expect(run.code).toBe(1)
      expect(run.stderr).toMatch(/scalar target failed during verify/)
      expect(yield* snapshot(`${cwd}/out`)).toEqual({})
    }),
  120_000,
)

it.effect.each(['sdk', 'scalar', 'mcp'] as const)(
  '%s --verify without TypeScript fails with the install command',
  (target) =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        [target, petstore, '--verify', '-o', 'out'],
        {
          cwd,
          generators: withoutTypescript,
        },
      )
      expect(run.code).toBe(1)
      expect(run.stderr).toContain('--verify needs TypeScript')
      expect(run.stderr).toContain('npm install typescript')
      expect(yield* snapshot(`${cwd}/out`)).toEqual({})
    }),
  120_000,
)

it.effect(
  'generate --verify without TypeScript fails before writing',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        [
          'generate',
          petstore,
          '-t',
          'openapi',
          '-t',
          'sdk',
          '--verify',
          '-o',
          'out',
        ],
        { cwd, generators: withoutTypescript },
      )
      expect(run.code).toBe(1)
      expect(run.stderr).toContain('--verify needs TypeScript')
      expect(yield* snapshot(`${cwd}/out`)).toEqual({})
    }),
  120_000,
)
