/**
 * Behavior of `CodeFormatter`, the one formatting step for generated output
 * (issue 67). Every case goes through the public service the generators and
 * CLI targets use: formatted files satisfy `prettier.check` with specemit's
 * options and formatting them again changes nothing; a file Prettier cannot
 * parse, a file whose formatting never settles and a file over the size
 * limit are kept as generated and reported; files that are not code, binary
 * contents and vendored paths are not touched; and the disabled formatter
 * returns everything as is. Worker threads are covered by
 * `code-formatter-workers.spec.ts`.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { check } from 'prettier'
import {
  maxFormatCharacters,
  maxFormatPasses,
  prettierOptionsFor,
} from '../../src/formatting/code-formatter.config'
import { formatFilesWith } from '../../src/formatting/code-formatter.files'
import {
  formatDiagnostics,
  formatFailedCode,
  formatSkippedCode,
} from '../../src/formatting/code-formatter.report'
import { CodeFormatter } from '../../src/formatting/code-formatter.service'
import { formatSourceWith } from '../../src/formatting/code-formatter.source'

/** A schema registry the way the emitter writes it: quoted keys on one long line. */
const registry = `export const petSchemas = {"addPet": {"body": z.object({"id": z.number().int().optional(), "name": z.string(), "photoUrls": z.array(z.string()), "status": z.enum(["available", "pending", "sold"]).optional()})}}\n`

/** Generated files of every kind the formatter handles, each written untidily. */
const untidy = [
  { path: 'sdk/pet.schemas.ts', content: registry },
  { path: 'sdk/package.json', content: '{"name":"x","version":"1.0.0"}' },
  { path: 'sdk/README.md', content: '# SDK\n\n\n*  one\n*  two\n' },
  {
    path: 'docs/pet.mdx',
    content: '---\ntitle: Pet\n---\n\n|a|b|\n|-|-|\n|1|2|\n',
  },
  {
    path: 'openapi/openapi.yaml',
    content: 'openapi:   3.1.0\ninfo: {title: x}\n',
  },
  { path: 'scalar/index.html', content: '<html><body><p>hi</p></body></html>' },
]

/**
 * Tell whether one file is formatted.
 * @param file - Path and text of a generated file.
 * @returns A lazy check resolving true when Prettier, with specemit's options, would leave the text as it is.
 */
const isFormatted = (file: { path: string; content: string }) =>
  Effect.promise(() => check(file.content, prettierOptionsFor(file.path)))

it.effect('formats every kind of generated file and is idempotent', () =>
  Effect.gen(function* () {
    const formatter = yield* CodeFormatter
    const first = yield* formatter.formatFiles(untidy)
    expect(first.report).toMatchObject({ formatted: 6, failures: [] })
    for (const file of first.files)
      expect(yield* isFormatted(file), file.path).toBe(true)
    const second = yield* formatter.formatFiles(first.files)
    expect(second.files).toEqual(first.files)
  }),
)

it.effect('writes the schema registry with plain keys on short lines', () =>
  Effect.gen(function* () {
    const formatter = yield* CodeFormatter
    const text = yield* formatter.formatSource('sdk/pet.schemas.ts', registry)
    expect(text).toContain('  addPet: {\n    body: z.object({\n      id: ')
    expect(text).toContain("z.enum(['available', 'pending', 'sold'])")
    expect(
      Math.max(...text.split('\n').map((line) => line.length)),
    ).toBeLessThanOrEqual(100)
  }),
)

it.effect('keeps a file Prettier cannot parse and reports it', () =>
  Effect.gen(function* () {
    const formatter = yield* CodeFormatter
    const broken = { path: 'sdk/broken.ts', content: 'export const = {{\n' }
    const { files, report } = yield* formatter.formatFiles([broken, untidy[1]!])
    expect(files[0]).toEqual(broken)
    expect(files[1]?.content).toBe(
      '{\n  "name": "x",\n  "version": "1.0.0"\n}\n',
    )
    expect(report.formatted).toBe(1)
    expect(report.failures.map((failure) => failure.path)).toEqual([
      broken.path,
    ])
    const [warning] = formatDiagnostics(report, 'out')
    expect(warning).toMatchObject({
      code: formatFailedCode,
      severity: 'warning',
    })
    expect(warning?.message).toContain('Kept out/sdk/broken.ts as generated')
    const failure = yield* Effect.flip(
      formatter.formatSource(broken.path, broken.content),
    )
    expect(failure._tag).toBe('Specemit.FormatFailed')
    expect(failure.path).toBe(broken.path)
  }),
)

it.effect('leaves files over the size limit as generated, with one note', () =>
  Effect.gen(function* () {
    const formatter = yield* CodeFormatter
    const line = 'export const a = {"b": 1}\n'
    const large = ['sdk/a.ts', 'sdk/b.ts'].map((path) => ({
      path,
      content: line.repeat(Math.ceil(maxFormatCharacters / line.length) + 1),
    }))
    const { files, report } = yield* formatter.formatFiles(large)
    expect(files).toEqual(large)
    expect(report.skippedBySize).toEqual(['sdk/a.ts', 'sdk/b.ts'])
    const notes = formatDiagnostics(report)
    expect(notes).toHaveLength(1)
    expect(notes[0]).toMatchObject({
      code: formatSkippedCode,
      severity: 'info',
    })
    expect(notes[0]?.message).toBe(
      'Left 2 generated files unformatted because each is longer than 2,000,000 characters: sdk/a.ts, sdk/b.ts.',
    )
  }),
)

it.effect('does not touch other file types, bytes or kept paths', () =>
  Effect.gen(function* () {
    const formatter = yield* CodeFormatter
    const files = [
      { path: 'mcp/.env.example', content: 'A =  1' },
      {
        path: 'scalar/logo.json',
        content: new TextEncoder().encode('{"a":1}'),
      },
      { path: 'scalar/scalar.js', content: 'var a=1' },
    ]
    const outcome = yield* formatter.formatFiles(files, {
      keep: new Set(['scalar/scalar.js']),
    })
    expect(outcome.files).toEqual(files)
    expect(outcome.report).toMatchObject({ formatted: 0, untouched: 3 })
  }),
)

it.effect('keeps a file whose formatting never settles and reports it', () =>
  Effect.gen(function* () {
    // A formatter that changes its own output every time, so no pass is a fixed point.
    const restless = formatSourceWith((source) => Promise.resolve(`${source} `))
    const file = { path: 'sdk/restless.ts', content: 'export const a = 1\n' }
    const { files, report } = yield* formatFilesWith(restless, [file])
    expect(files).toEqual([file])
    expect(report.formatted).toBe(0)
    expect(report.failures).toEqual([
      {
        path: file.path,
        message: `the output still changed after ${maxFormatPasses} formatting passes`,
      },
    ])
    expect(formatDiagnostics(report, 'out')).toEqual([
      {
        code: formatFailedCode,
        severity: 'warning',
        message: `Kept out/sdk/restless.ts as generated: Prettier could not format it (the output still changed after ${maxFormatPasses} formatting passes).`,
      },
    ])
  }),
)

it.effect('returns everything unchanged when formatting is turned off', () =>
  Effect.gen(function* () {
    const formatter = yield* CodeFormatter
    const outcome = yield* formatter.formatFiles(untidy)
    expect(outcome.files).toEqual(untidy)
    expect(outcome.report).toMatchObject({ formatted: 0, untouched: 6 })
    expect(formatDiagnostics(outcome.report)).toEqual([])
  }).pipe(Effect.provideService(CodeFormatter, CodeFormatter.disabled)),
)
