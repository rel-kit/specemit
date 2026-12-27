/**
 * Spec for the manifest's `source.path`: a specification inside the working
 * directory is recorded relative to the output folder, while one outside it
 * (or written to an output folder outside it) is recorded by file name only,
 * so the manifest holds no machine-specific folders and is byte-identical
 * whichever directory the same file is generated from.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  fixture,
  readText,
  runCommand,
  tempDir,
  writeFiles,
} from './support/harness'

/**
 * Read the manifest a run wrote.
 * @param out - Absolute output folder.
 * @returns Its text.
 */
const manifestText = (out: string) => readText(`${out}/specemit.manifest.json`)

it.effect(
  'a specification inside the working directory is relative to the output folder',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, {
        'api/openapi.json': yield* readText(fixture('petstore-v3.json')),
      })
      const run = yield* runCommand(
        ['convert', 'api/openapi.json', '-o', 'out'],
        { cwd },
      )
      expect(run.code).toBe(0)
      const source = JSON.parse(yield* manifestText(`${cwd}/out`)).source
      expect(source).toMatchObject({
        kind: 'file',
        path: '../api/openapi.json',
      })
    }),
)

it.effect(
  'a specification outside the working directory is recorded by file name only',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['convert', fixture('petstore-v3.json'), '-o', 'out'],
        { cwd },
      )
      expect(run.code).toBe(0)
      const text = yield* manifestText(`${cwd}/out`)
      expect(JSON.parse(text).source).toMatchObject({
        kind: 'file',
        path: 'petstore-v3.json',
      })
      expect(text).not.toContain('..')
      expect(text).not.toContain(fixture(''))
    }),
)

it.effect(
  'an output folder outside the working directory also keeps only the file name',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const elsewhere = yield* tempDir
      yield* writeFiles(cwd, {
        'openapi.json': yield* readText(fixture('petstore-v3.json')),
      })
      const run = yield* runCommand(
        ['convert', 'openapi.json', '-o', `${elsewhere}/out`],
        { cwd },
      )
      expect(run.code).toBe(0)
      const source = JSON.parse(yield* manifestText(`${elsewhere}/out`)).source
      expect(source.path).toBe('openapi.json')
    }),
)

it.effect(
  'the same out-of-tree file from two working directories gives identical manifest bytes',
  () =>
    Effect.gen(function* () {
      const first = yield* tempDir
      const second = yield* tempDir
      yield* writeFiles(second, { 'nested/deeper/.keep': '' })
      const args = (out: string) => [
        'convert',
        fixture('petstore-v3.json'),
        '-o',
        out,
      ]
      expect((yield* runCommand(args('out'), { cwd: first })).code).toBe(0)
      expect(
        (yield* runCommand(args('out'), { cwd: `${second}/nested/deeper` }))
          .code,
      ).toBe(0)
      const a = yield* manifestText(`${first}/out`)
      const b = yield* manifestText(`${second}/nested/deeper/out`)
      expect(b).toBe(a)
    }),
)
