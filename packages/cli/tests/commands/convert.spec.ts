/**
 * Spec for `specemit convert`, the `openapi` target: the files each `--format`
 * writes, `--provenance`, Postman collection input, option precedence
 * (flag → config → default), the manifest it records, and the shape of the
 * `--json` result. Runs use temporary working directories.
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
  'writes openapi.json and openapi.yaml with a manifest by default',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['convert', fixture('petstore-v3.json'), '-o', 'out'],
        { cwd },
      )
      expect(run.code).toBe(0)
      const files = yield* snapshot(`${cwd}/out`)
      expect(Object.keys(files)).toEqual([
        'openapi/openapi.json',
        'openapi/openapi.yaml',
        'specemit.manifest.json',
      ])
      expect(JSON.parse(files['openapi/openapi.json'] ?? '{}').openapi).toMatch(
        /^3\.1\./,
      )
      const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
      expect(manifest).toMatchObject({
        manifestVersion: 1,
        cli: { name: 'specemit' },
        source: { kind: 'file' },
        api: { title: 'Swagger Petstore - OpenAPI 3.0', version: '1.0.19' },
        targets: {
          openapi: { options: { format: 'both', provenance: false } },
        },
      })
      expect(manifest.source.path).not.toMatch(/^\//)
      expect(
        manifest.targets.openapi.files.map((f: { path: string }) => f.path),
      ).toEqual(['openapi.json', 'openapi.yaml'])
    }),
)

it.effect('converts a Postman collection with --format both', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const input = fixture(
      'artifact-workflows/postman-repeated-request-no-responses.json',
    )
    const run = yield* runCommand(
      ['convert', input, '--format', 'both', '-o', 'out'],
      { cwd },
    )
    expect(run.code).toBe(0)
    const yaml = yield* readText(`${cwd}/out/openapi/openapi.yaml`)
    expect(yaml).toMatch(/^openapi: 3\.1\./m)
  }),
)

it.effect(
  'takes the format from the config and lets the flag override it',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, {
        'specemit.config.json': JSON.stringify({
          input: fixture('petstore-v3.json'),
          out: 'gen',
          openapi: { format: 'yaml' },
        }),
      })
      const fromConfig = yield* runCommand(['convert'], { cwd })
      expect(fromConfig.code).toBe(0)
      expect(Object.keys(yield* snapshot(`${cwd}/gen/openapi`))).toEqual([
        'openapi.yaml',
      ])
      const overridden = yield* runCommand(['convert', '--format', 'json'], {
        cwd,
      })
      expect(overridden.code).toBe(0)
      expect(Object.keys(yield* snapshot(`${cwd}/gen/openapi`))).toEqual([
        'openapi.json',
      ])
    }),
)

it.effect('adds x-specemit-provenance with --provenance', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      [
        'convert',
        fixture('petstore-v3.json'),
        '--provenance',
        '--format',
        'json',
        '-o',
        'out',
      ],
      { cwd },
    )
    expect(run.code).toBe(0)
    const document = JSON.parse(
      yield* readText(`${cwd}/out/openapi/openapi.json`),
    )
    expect(document['x-specemit-provenance']).toMatchObject({
      sourceFormat: 'openapi-json',
    })
  }),
)

it.effect('rejects a format outside json, yaml and both with exit 2', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['convert', fixture('petstore-v3.json'), '--format', 'xml'],
      { cwd },
    )
    expect(run.code).toBe(2)
    expect(run.stderr).toMatch(/json.*yaml.*both/s)
    expect(yield* snapshot(`${cwd}/specemit`)).toEqual({})
  }),
)

it.effect('reports targets, files and diagnostics in one --json document', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['convert', fixture('petstore-v3.json'), '--json'],
      { cwd, json: true },
    )
    expect(run.code).toBe(0)
    const document = JSON.parse(run.stdout)
    expect(document).toMatchObject({
      ok: true,
      command: 'convert',
      result: {
        outDir: './specemit',
        targets: [
          { target: 'openapi', created: ['openapi.json', 'openapi.yaml'] },
        ],
        diagnostics: [],
      },
    })
  }),
)
