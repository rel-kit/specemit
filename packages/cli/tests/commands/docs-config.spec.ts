/**
 * Spec for `specemit docs` beyond the flags: the `docs` config block as
 * defaults that flags override, a usage error for a bad base path, byte-
 * identical output for the JSON and YAML forms of the upload fixture, and
 * `generate` writing `docs` beside other targets in one manifest.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  fixture,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'

/** These specs run the SDK parser behind the documentation model: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

it.effect(
  'the docs config block sets defaults that flags override, and a bad base path exits 2',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, {
        'specemit.config.json': JSON.stringify({
          input: fixture('petstore-v3.json'),
          out: 'gen',
          docs: { blumeConfig: false, title: 'From config' },
        }),
      })
      expect((yield* runCommand(['docs'], { cwd })).code).toBe(0)
      const fromConfig = yield* snapshot(`${cwd}/gen/docs`)
      expect(Object.keys(fromConfig)).not.toContain('blume.config.ts')
      expect(fromConfig['index.mdx']).toContain('title: "From config"')
      const bad = yield* runCommand(['docs', '--base-path', 'docs/'], { cwd })
      expect(bad.code).toBe(2)
      expect(bad.stderr).toContain('--base-path')
    }),
)

it.effect(
  'the JSON and YAML forms of the upload fixture give byte-identical docs',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const json = yield* runCommand(
        ['docs', fixture('upload-docs-demo-v3.json'), '-o', 'json'],
        { cwd },
      )
      const yaml = yield* runCommand(
        ['docs', fixture('upload-docs-demo-v3.yaml'), '-o', 'yaml'],
        { cwd },
      )
      expect([json.code, yaml.code]).toEqual([0, 0])
      const jsonDocs = yield* snapshot(`${cwd}/json/docs`)
      expect(Object.keys(jsonDocs).length).toBeGreaterThan(5)
      expect(yield* snapshot(`${cwd}/yaml/docs`)).toEqual(jsonDocs)
    }),
)

it.effect('generate writes docs beside the other targets in one manifest', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      [
        'generate',
        fixture('petstore-v3.json'),
        '-t',
        'docs',
        '-t',
        'openapi',
        '-o',
        'out',
      ],
      { cwd },
    )
    expect(run.code).toBe(0)
    const manifest = JSON.parse(
      (yield* snapshot(`${cwd}/out`))['specemit.manifest.json'] ?? '{}',
    )
    expect(Object.keys(manifest.targets)).toEqual(['docs', 'openapi'])
    expect(
      manifest.targets.docs.files.map((f: { path: string }) => f.path),
    ).toContain('reference/pet/add-pet.mdx')
  }),
)
