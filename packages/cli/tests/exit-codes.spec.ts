/**
 * Spec for the single exit-code mapping: every CLI error class maps to its
 * documented status, real runs end with 0, 1, 2, 3 and 130, interruption is
 * 130, and a header value passed with `--header` never appears in stdout,
 * stderr, the `--json` document or the manifest, even when the run fails.
 */
import { expect, it } from '@effect/vitest'
import * as Cause from 'effect/Cause'
import * as Effect from 'effect/Effect'
import * as Exit from 'effect/Exit'
import * as Errors from '../src/errors'
import { outcomeReport } from '../src/exit-codes'
import { Prompter } from '../src/services/prompter.service'
import {
  fixture,
  readText,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from './support/harness'

const source = { kind: 'file', display: 'x.json' } as const

it('maps every CLI error to one exit status', () => {
  const cases: ReadonlyArray<[Errors.CliFailure, number]> = [
    [
      new Errors.MissingAnswer({
        prompt: 'input',
        flag: '<spec>',
        configKey: 'input',
      }),
      2,
    ],
    [new Errors.UsageError({ detail: 'bad' }), 2],
    [new Errors.ConfigInvalid({ path: 'c.ts', key: 'x', detail: 'bad' }), 2],
    [new Errors.ManifestInvalid({ path: 'm.json', detail: 'bad' }), 2],
    [new Errors.OutputConflict({ files: ['sdk/a.ts'] }), 2],
    [new Errors.SpecUnreachable({ source, reason: 'gone' }), 3],
    [
      new Errors.SpecInvalid({
        source,
        code: 'X',
        detail: 'bad',
        diagnostics: [],
      }),
      3,
    ],
    [
      new Errors.TargetFailed({
        target: 'sdk',
        phase: 'render',
        detail: 'bad',
        diagnostics: [],
      }),
      1,
    ],
    [new Errors.OutputWriteFailed({ path: 'out', detail: 'bad' }), 1],
    [new Errors.PromptFailed({ prompt: 'input', cause: new Error('tty') }), 1],
    [new Errors.PromptCancelled({ prompt: 'input' }), 130],
  ]
  for (const [error, code] of cases)
    expect(outcomeReport(Exit.fail(error))?.exitCode).toBe(code)
  expect(outcomeReport(Exit.void)).toBeUndefined()
  expect(outcomeReport(Exit.failCause(Cause.interrupt()))?.exitCode).toBe(130)
  expect(outcomeReport(Exit.die(new Error('boom')))?.exitCode).toBe(1)
})

it.effect('real runs end with 0, 1, 2, 3 and 130', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const petstore = fixture('petstore-v3.json')
    yield* writeFiles(cwd, {
      'blocked/openapi': 'a file where the target folder belongs',
    })
    const codes = [
      (yield* runCommand(['inspect', petstore], { cwd })).code,
      (yield* runCommand(['convert', petstore, '-o', 'blocked', '--force'], {
        cwd,
      })).code,
      (yield* runCommand(['inspect', petstore, '--unknown-flag'], { cwd }))
        .code,
      (yield* runCommand(['inspect', 'missing.yaml'], { cwd })).code,
      (yield* runCommand(['inspect'], {
        cwd,
        answers: { input: Prompter.cancel },
      })).code,
    ]
    expect(codes).toEqual([0, 1, 2, 3, 130])
  }),
)

it.effect(
  'an unknown command prints the error and usage to stderr and exits 2',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(['generat'], { cwd })
      expect(run.code).toBe(2)
      expect(run.stdout).toBe('')
      expect(run.stderr).toContain('Unknown subcommand')
      expect(run.stderr).toContain('USAGE')
    }),
)

it.effect(
  'header values never appear in output, errors, --json or the manifest',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const secret = 'Bearer top-secret-value'
      const body = yield* readText(fixture('petstore-v3.json'))
      const good = 'https://specs.example.test/openapi.json'
      const bad = 'https://specs.example.test/broken.json?key=k'
      const http = { [good]: { body }, [bad]: { status: 500, body: secret } }
      const runs = [
        yield* runCommand(
          ['convert', good, '-H', `Authorization: ${secret}`, '-o', 'out'],
          { cwd, http },
        ),
        yield* runCommand(
          ['convert', bad, '-H', `Authorization: ${secret}`, '--json'],
          { cwd, http, json: true },
        ),
        yield* runCommand(['inspect', good, '-H', `X-Broken ${secret}`], {
          cwd,
          http,
        }),
      ]
      expect(runs.map((run) => run.code)).toEqual([0, 3, 2])
      for (const run of runs)
        expect(run.stdout + run.stderr).not.toContain('top-secret')
      const files = yield* snapshot(cwd)
      for (const content of Object.values(files))
        expect(content).not.toContain('top-secret')
      expect(runs[1]?.stdout).not.toContain('key=k')
    }),
)

it('maps a serve failure to exit 1 naming the host and port', () => {
  const error = new Errors.ServeFailed({
    host: '127.0.0.1',
    port: 8787,
    detail: 'address in use',
  })
  expect(outcomeReport(Exit.fail(error))).toMatchObject({
    exitCode: 1,
    phase: 'serve',
    message: expect.stringContaining('127.0.0.1:8787'),
  })
})
