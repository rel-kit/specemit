/**
 * Spec for the interactive `generate` flow through scripted answers: bare
 * `specemit` asks for the input, targets, output folder and SDK package
 * name, generates and saves the answers to `specemit.config.ts`; only
 * missing answers are asked; declining the save offer leaves no config; and
 * cancelling a prompt exits 130 and writes nothing.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { Prompter } from '../../src/services/prompter.service'
import {
  fixture,
  readText,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'

/** These specs run real generators (and sometimes `tsc`), so the limit is explicit and generous: 300 s per test. */
vi.setConfig({ testTimeout: 300_000 })

const petstore = fixture('petstore-v3.json')

/** Top-level folders of a snapshot. */
const folders = (files: Readonly<Record<string, string>>) =>
  [...new Set(Object.keys(files).map((path) => path.split('/')[0]))].sort()

it.effect(
  'bare specemit in a terminal asks for everything, generates and saves the answers',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand([], {
        cwd,
        answers: {
          input: petstore,
          targets: ['sdk', 'openapi'],
          out: 'generated',
          'sdk.packageName': 'my-petstore-sdk',
          saveConfig: true,
        },
      })
      expect(run.code).toBe(0)
      const files = yield* snapshot(`${cwd}/generated`)
      expect(JSON.parse(files['sdk/package.json'] ?? '{}').name).toBe(
        'my-petstore-sdk',
      )
      expect(folders(files)).toEqual([
        'openapi',
        'sdk',
        'specemit.manifest.json',
      ])
      const config = yield* readText(`${cwd}/specemit.config.ts`)
      expect(config).toContain('"targets": [\n    "sdk",\n    "openapi"\n  ]')
      expect(config).toContain('"packageName": "my-petstore-sdk"')
      const again = yield* runCommand(['generate'], { cwd })
      expect(again.code).toBe(0)
      expect(yield* snapshot(`${cwd}/generated`)).toEqual(files)
    }),
  240_000,
)

it.effect(
  'asks only for what is missing and does not offer to save over a config',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, {
        'specemit.config.json': JSON.stringify({ input: petstore, out: 'gen' }),
      })
      const run = yield* runCommand(['generate'], {
        cwd,
        answers: { targets: ['openapi'] },
      })
      expect(run.code).toBe(0)
      expect(folders(yield* snapshot(`${cwd}/gen`))).toEqual([
        'openapi',
        'specemit.manifest.json',
      ])
      expect(Object.keys(yield* snapshot(cwd))).not.toContain(
        'specemit.config.ts',
      )
    }),
  120_000,
)

it.effect(
  'declining the save offer leaves no config file',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(['generate', petstore, '-o', 'out'], {
        cwd,
        answers: { targets: ['openapi'], saveConfig: false },
      })
      expect(run.code).toBe(0)
      expect(Object.keys(yield* snapshot(cwd))).not.toContain(
        'specemit.config.ts',
      )
    }),
  120_000,
)

it.effect('cancelling a prompt exits 130 and writes nothing', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['generate', petstore], {
      cwd,
      answers: { targets: Prompter.cancel },
    })
    expect(run.code).toBe(130)
    expect(yield* snapshot(cwd)).toEqual({})
  }),
)
