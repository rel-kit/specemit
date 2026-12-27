/**
 * Spec for generator logging: logs are off by default and appear only with
 * `--log-level`. The SDK generator's synchronous compiler steps start their
 * own fibers, which used to log an `INFO` line even with logs off; the
 * targets now align those steps with the CLI's level. The spec watches every
 * console method and both process streams, where Effect's logger writes,
 * during `sdk` and `mcp` runs.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { inspect } from 'node:util'
import { fixture, runCommand, tempDir } from '../support/harness'

vi.setConfig({ testTimeout: 120_000 })

const petstore = fixture('petstore-v3.json')

/**
 * Run a command while recording everything written through `console`.
 * @param argv - Command arguments.
 * @returns The exit code and every console line.
 */
const runLogged = (argv: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const lines: Array<string> = []
    const record = (...args: ReadonlyArray<string | Uint8Array>) => {
      lines.push(args.map((arg) => inspect(arg)).join(' '))
      return true
    }
    const recordChunk = (chunk: string | Uint8Array) => {
      lines.push(inspect(chunk))
      return true
    }
    const spies = [
      ...(['log', 'info', 'warn', 'error', 'debug'] as const).map((method) =>
        vi.spyOn(console, method).mockImplementation(record),
      ),
      vi.spyOn(process.stderr, 'write').mockImplementation(recordChunk),
      vi.spyOn(process.stdout, 'write').mockImplementation(recordChunk),
    ]
    const run = yield* runCommand(argv, { cwd }).pipe(
      Effect.ensuring(
        Effect.sync(() => spies.forEach((spy) => spy.mockRestore())),
      ),
    )
    return { code: run.code, lines }
  })

it.effect.each(['sdk', 'mcp'] as const)(
  '%s writes no generator log line by default',
  (target) =>
    Effect.gen(function* () {
      const run = yield* runLogged([target, petstore, '-o', 'out'])
      expect(run.code).toBe(0)
      expect(
        run.lines.filter((line) => line.includes('Operation completed')),
      ).toEqual([])
    }),
)

it.effect('--log-level info shows the generator log lines', () =>
  Effect.gen(function* () {
    const run = yield* runLogged([
      'sdk',
      petstore,
      '--log-level',
      'info',
      '-o',
      'out',
    ])
    expect(run.code).toBe(0)
    expect(run.lines.length).toBeGreaterThan(0)
    expect(run.lines.some((line) => line.includes('Operation completed'))).toBe(
      true,
    )
  }),
)
