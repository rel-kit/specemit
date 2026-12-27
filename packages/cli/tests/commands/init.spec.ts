/**
 * Spec for `specemit init`: a scripted interactive session writes
 * `specemit.config.ts` from the answers without generating, flags make it
 * non-interactive, a missing answer without prompts names its flag (exit 2),
 * an existing file needs confirmation or `--force`, `--dry-run` writes nothing,
 * and the written config drives `convert` with no prompts.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  fixture,
  readText,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'

it.effect(
  'writes specemit.config.ts from scripted answers without generating',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(['init'], {
        cwd,
        answers: {
          input: './openapi.yaml',
          targets: ['sdk', 'openapi'],
          out: './generated',
        },
      })
      expect(run.code).toBe(0)
      expect(Object.keys(yield* snapshot(cwd))).toEqual(['specemit.config.ts'])
      const source = yield* readText(`${cwd}/specemit.config.ts`)
      expect(source).toContain("import { defineConfig } from 'specemit'")
      expect(source).toContain('"input": "./openapi.yaml"')
      expect(source).toContain('"targets": [\n    "sdk",\n    "openapi"\n  ]')
    }),
)

it.effect('takes every answer from flags without prompting', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      [
        'init',
        './api.json',
        '-t',
        'docs',
        '-t',
        'postman',
        '-o',
        'out',
        '--config',
        'conf/specemit.config.json',
      ],
      { cwd },
    )
    expect(run.code).toBe(0)
    expect(
      JSON.parse(yield* readText(`${cwd}/conf/specemit.config.json`)),
    ).toEqual({
      input: './api.json',
      out: 'out',
      targets: ['docs', 'postman'],
    })
  }),
)

it.effect(
  'without prompts a missing target list names --target and "targets" (exit 2)',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(['init', './api.json'], { cwd })
      expect(run.code).toBe(2)
      expect(run.stderr).toContain('--target')
      expect(run.stderr).toContain('"targets"')
      expect(yield* snapshot(cwd)).toEqual({})
    }),
)

it.effect(
  'replaces an existing config only when confirmed or with --force',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, { 'specemit.config.json': '{"input":"old.json"}' })
      const declined = yield* runCommand(
        ['init', 'new.json', '-t', 'sdk', '-o', 'o'],
        { cwd, answers: { overwrite: false } },
      )
      expect(declined.code).toBe(0)
      expect(yield* readText(`${cwd}/specemit.config.json`)).toBe(
        '{"input":"old.json"}',
      )
      const noPrompt = yield* runCommand(
        ['init', 'new.json', '-t', 'sdk', '-o', 'o'],
        { cwd },
      )
      expect(noPrompt.code).toBe(2)
      const forced = yield* runCommand(
        ['init', 'new.json', '-t', 'sdk', '-o', 'o', '--force'],
        { cwd },
      )
      expect(forced.code).toBe(0)
      expect(
        JSON.parse(yield* readText(`${cwd}/specemit.config.json`)).input,
      ).toBe('new.json')
    }),
)

it.effect('--dry-run writes nothing', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['init', 'x.json', '-t', 'sdk', '--dry-run'],
      { cwd },
    )
    expect(run.code).toBe(0)
    expect(yield* snapshot(cwd)).toEqual({})
  }),
)

it.effect('the written config drives convert with no prompts', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const input = fixture('petstore-v3.json')
    expect(
      (yield* runCommand(
        [
          'init',
          input,
          '-t',
          'openapi',
          '-o',
          'gen',
          '--config',
          'specemit.config.json',
        ],
        { cwd },
      )).code,
    ).toBe(0)
    const run = yield* runCommand(['convert'], { cwd })
    expect(run.code).toBe(0)
    expect(Object.keys(yield* snapshot(`${cwd}/gen`))).toContain(
      'openapi/openapi.json',
    )
  }),
)
