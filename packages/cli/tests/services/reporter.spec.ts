/**
 * Spec for `Reporter` output routing: with `--json` stdout holds exactly one
 * JSON document (for success and for failure) and progress goes to stderr;
 * in plain mode results go to stdout and failures to stderr; mode detection
 * picks the JSON reporter for `--json` and disables prompts without a terminal.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { fixture, runCommand, runDetected, tempDir } from '../support/harness'

it.effect(
  '--json writes exactly one JSON document to stdout and progress to stderr',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['inspect', fixture('petstore-v3.json'), '--json'],
        { cwd, json: true },
      )
      expect(run.code).toBe(0)
      expect(() => JSON.parse(run.stdout)).not.toThrow()
      expect(run.stdout.trim().startsWith('{')).toBe(true)
      expect(run.stdout.trim().endsWith('}')).toBe(true)
      expect(run.stderr).toContain('Validating specification')
      expect(run.stdout).not.toContain('Validating specification')
    }),
)

it.effect('--json reports a failure as one document with ok: false', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['inspect', 'missing.json', '--json'], {
      cwd,
      json: true,
    })
    expect(run.code).toBe(3)
    expect(JSON.parse(run.stdout)).toMatchObject({
      ok: false,
      error: { tag: 'Cli.SpecUnreachable', exitCode: 3 },
    })
  }),
)

it.effect('plain mode prints results on stdout and failures on stderr', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const ok = yield* runCommand(['inspect', fixture('petstore-v3.json')], {
      cwd,
    })
    const failed = yield* runCommand(['inspect', 'missing.json'], { cwd })
    expect(ok.stdout).toContain('Operations: 19')
    expect(failed.stdout).toBe('')
    expect(failed.stderr).toContain('error: Cannot read missing.json')
  }),
)

it.effect(
  'mode detection uses JSON for --json and never prompts without a terminal',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const json = yield* runDetected(
        ['inspect', fixture('petstore-v3.json'), '--json'],
        { cwd },
      )
      expect(JSON.parse(json.stdout).ok).toBe(true)
      const noTerminal = yield* runDetected(['inspect'], {
        cwd,
        terminal: false,
      })
      expect(noTerminal.code).toBe(2)
    }),
)
