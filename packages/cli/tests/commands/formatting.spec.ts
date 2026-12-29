/**
 * Spec for the formatting of generated output (issue 67). Every target of
 * the CLI is run on the petstore fixture and each code, JSON, Markdown, MDX,
 * YAML and HTML file it wrote must already be what Prettier, with specemit's
 * fixed options, would write: `prettier.check` passes on all of them. Two
 * files are written byte for byte instead: the vendored `scalar/scalar.js`
 * bundle and the normalized `openapi.json`, whose hash is the manifest's
 * `canonicalSha256` (asserted here). The SDK run uses
 * `--verify`, so the compiler sees the formatted files. `--no-format` and
 * `format: false` in the configuration file write the files as emitted, and
 * the schema registry of the formatted SDK has no long one-line objects.
 */
import { createHash } from 'node:crypto'
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { check } from 'prettier'
import {
  isFormattedPath,
  prettierOptionsFor,
} from '@specemit/sdk-generator-shared/formatting/code-formatter.config'
import {
  fixture,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'
import { realSpawner } from '../support/spawner'

/** These specs run real generators (and once `tsc`), so the limit is explicit and generous: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

const petstore = fixture('petstore-v3.json')

/** Files written byte for byte: the third-party Scalar bundle and the normalized OpenAPI document. */
const verbatim = [
  'scalar/scalar.js',
  'scalar/openapi.json',
  'openapi/openapi.json',
]

/** Schema registry of the petstore SDK, the file the issue showed as one long line. */
const registry = 'sdk/resources/pet/pet.schemas.ts'

/** One run per target, with the arguments that make it write the most files. */
const targets = [
  ['sdk', ['sdk', petstore, '--tests', '--verify']],
  ['docs', ['docs', petstore]],
  ['scalar', ['scalar', petstore]],
  ['postman', ['postman', petstore]],
  // The tag makes the manifest record a short array, which is written on one line.
  ['mcp', ['mcp', petstore, '--tag', 'pet']],
  ['openapi', ['convert', petstore]],
] as const

/**
 * List the written files Prettier would still change.
 * @param files - Written files by path relative to the output folder.
 * @returns A lazy check yielding the paths of formattable files that are not formatted; empty when the output is clean.
 */
const unformatted = (files: Readonly<Record<string, string>>) =>
  Effect.forEach(
    Object.entries(files).filter(
      ([path]) => isFormattedPath(path) && !verbatim.includes(path),
    ),
    ([path, content]) =>
      Effect.promise(() => check(content, prettierOptionsFor(path))).pipe(
        Effect.map((clean) => (clean ? [] : [path])),
      ),
  ).pipe(Effect.map((found) => found.flat()))

it.effect.each(targets)(
  'writes only Prettier-formatted files for the %s target',
  ([target, argv]) =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand([...argv, '-o', 'out'], {
        cwd,
        spawner: realSpawner,
      })
      expect(run.code).toBe(0)
      const files = yield* snapshot(`${cwd}/out`)
      const written = Object.keys(files).filter((path) =>
        path.startsWith(`${target}/`),
      )
      expect(written.length).toBeGreaterThan(0)
      expect(yield* unformatted(files)).toEqual([])
    }),
  240_000,
)

it.effect(
  'writes the schema registry with plain keys and no long lines',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(['sdk', petstore, '-o', 'out'], { cwd })
      expect(run.code).toBe(0)
      const text = (yield* snapshot(`${cwd}/out`))[registry] ?? ''
      expect(text).toContain(
        'export const petSchemas = {\n  updatePet: {\n    input: z.strictObject({ body:',
      )
      expect(text).not.toContain('{"')
      const longest = Math.max(...text.split('\n').map((line) => line.length))
      expect(longest).toBeLessThanOrEqual(140)
    }),
  120_000,
)

it.effect.each([
  ['--no-format', ['--no-format'], {}],
  ['format: false in the config', [], { format: false }],
] as const)(
  '%s writes the files as emitted',
  ([, flags, config]) =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, {
        'specemit.config.json': JSON.stringify(config),
      })
      const run = yield* runCommand(['sdk', petstore, '-o', 'out', ...flags], {
        cwd,
      })
      expect(run.code).toBe(0)
      const files = yield* snapshot(`${cwd}/out`)
      expect(files[registry]).toContain('z.strictObject({"body":')
      expect(yield* unformatted(files)).toContain(registry)
      const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
      expect(manifest.targets.sdk.options.format).toBe('none')
    }),
  120_000,
)

it.effect('writes the normalized OpenAPI document byte for byte', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['generate', petstore, '-t', 'openapi', '-t', 'scalar', '-o', 'out'],
      { cwd },
    )
    expect(run.code).toBe(0)
    const files = yield* snapshot(`${cwd}/out`)
    const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
    for (const path of ['openapi/openapi.json', 'scalar/openapi.json'])
      expect(
        createHash('sha256')
          .update(files[path] ?? '')
          .digest('hex'),
        path,
      ).toBe(manifest.source.canonicalSha256)
  }),
)
