/**
 * Spec for `specemit schema`: a JSON Schema file converts to Zod, to
 * TypeScript declarations, or both, on stdout or in the file given with `-o`,
 * with the same converter the hosted `/format-schema` route uses; a missing
 * file exits 3 naming it and documents that are not JSON objects exit 2; `--dry-run` writes
 * nothing; `--json` returns the content.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { fileURLToPath } from 'node:url'
import { convertJsonSchema } from '@specemit/sdk-generator-shared/json-schema-conversion'
import {
  readText,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'

const userSchema = fileURLToPath(
  new URL('../fixtures/user.schema.json', import.meta.url),
)

/** What the shared converter (and so the hosted route) produces for the fixture. */
const expected = Effect.gen(function* () {
  return yield* convertJsonSchema(JSON.parse(yield* readText(userSchema)))
})

it.effect('converts to Zod on stdout', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['schema', userSchema, '--to', 'zod'], {
      cwd,
    })
    expect(run.code).toBe(0)
    expect(run.stdout).toBe(`${(yield* expected).zod.trimEnd()}\n`)
    expect(run.stdout).toContain('z.object')
    expect(run.stdout).not.toContain('interface')
  }),
)

it.effect('converts to TypeScript declarations on stdout', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['schema', userSchema, '--to', 'typescript'],
      { cwd },
    )
    expect(run.code).toBe(0)
    expect(run.stdout).toBe(`${(yield* expected).ts.trimEnd()}\n`)
    expect(run.stdout).toContain('export interface User')
  }),
)

it.effect('writes both to the -o file and prints only its path', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      ['schema', userSchema, '-o', 'types/user.ts'],
      { cwd },
    )
    expect(run.code).toBe(0)
    expect(run.stdout.trim()).toBe('Wrote types/user.ts')
    const content = yield* readText(`${cwd}/types/user.ts`)
    expect(content).toContain('z.object')
    expect(content).toContain('export interface User')
    expect(Object.keys(yield* snapshot(cwd))).toEqual(['types/user.ts'])
  }),
)

it.effect('--dry-run writes nothing and --json carries the content', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(
      [
        'schema',
        userSchema,
        '--to',
        'zod',
        '-o',
        'user.ts',
        '--dry-run',
        '--json',
      ],
      { cwd, json: true },
    )
    expect(run.code).toBe(0)
    expect(JSON.parse(run.stdout).result).toMatchObject({
      to: 'zod',
      out: 'user.ts',
      dryRun: true,
    })
    const plain = yield* runCommand(
      ['schema', userSchema, '-o', 'user.ts', '--dry-run'],
      { cwd },
    )
    expect([plain.code, plain.stdout.trim()]).toEqual([
      0,
      'Would write user.ts',
    ])
    expect(yield* snapshot(cwd)).toEqual({})
  }),
)

it.effect('a missing file exits 3 and a non-object document exits 2', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    yield* writeFiles(cwd, { 'list.json': '[1, 2]', 'broken.json': '{' })
    const missing = yield* runCommand(['schema', 'nope.json'], { cwd })
    expect([missing.code, missing.stderr.trim()]).toEqual([
      3,
      'error: Cannot read nope.json: file not found. Check the path given for <schema>.',
    ])
    for (const file of ['list.json', 'broken.json']) {
      const run = yield* runCommand(['schema', file], { cwd })
      expect(run.code).toBe(2)
      expect(run.stderr).toContain('not a JSON Schema object')
    }
  }),
)

it.effect('without a terminal a missing file argument exits 2 naming it', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['schema'], { cwd })
    expect(run.code).toBe(2)
    expect(run.stderr).toContain('<schema>')
  }),
)

it.effect(
  'rejects an output kind outside zod, typescript and both with exit 2',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(['schema', userSchema, '--to', 'yup'], {
        cwd,
      })
      expect(run.code).toBe(2)
      expect(run.stderr).toContain('zod')
    }),
)
