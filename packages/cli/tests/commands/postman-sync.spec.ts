/**
 * Spec for `specemit postman sync`: after an operation is added to the
 * specification the collection gains its request and the report lists it as
 * added; unchanged requests are retained, `--dry-run` writes nothing, a missing
 * `--collection` exits 2 without a terminal, a collection file that does not
 * exist exits 3 naming it, and an invalid collection exits 1. A collection
 * too long to format is written with its serialized layout and reported
 * with `FORMAT_SKIPPED_LARGE`, like a file of a generated target.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  fixture,
  readText,
  runCommand,
  snapshot,
  tempDir,
  writeFiles,
} from '../support/harness'
import { petstoreWithPing } from '../support/specs'

/** These specs run real generators (and sometimes `tsc`), so the limit is explicit and generous: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

const petstore = fixture('petstore-v3.json')
const collection =
  'out/postman/swagger-petstore---openapi-3-0.postman_collection.json'

/** A working folder holding a generated collection and the extended specification. */
const prepared = Effect.gen(function* () {
  const cwd = yield* tempDir
  yield* runCommand(['postman', petstore, '-o', 'out'], { cwd })
  yield* writeFiles(cwd, { 'extended.json': yield* petstoreWithPing })
  return cwd
})

it.effect(
  'adds the new request to the collection and the report',
  () =>
    Effect.gen(function* () {
      const cwd = yield* prepared
      const run = yield* runCommand(
        [
          'postman',
          'sync',
          'extended.json',
          '--collection',
          collection,
          '--report',
          'changes.json',
        ],
        { cwd },
      )
      expect(run.code).toBe(0)
      expect(yield* readText(`${cwd}/${collection}`)).toContain('"ping"')
      const report = JSON.parse(yield* readText(`${cwd}/changes.json`))
      expect(report.changes).toContainEqual(
        expect.objectContaining({ kind: 'added', identity: 'GET /ping#1' }),
      )
      expect(
        report.changes.filter(
          (change: { kind: string }) => change.kind === 'removed',
        ),
      ).toEqual([])
      expect(run.stdout).toContain('+ GET /ping#1')
    }),
  120_000,
)

it.effect(
  '--dry-run reports the change and leaves the collection alone',
  () =>
    Effect.gen(function* () {
      const cwd = yield* prepared
      const before = yield* readText(`${cwd}/${collection}`)
      const run = yield* runCommand(
        [
          'postman',
          'sync',
          'extended.json',
          '--collection',
          collection,
          '--report',
          'changes.json',
          '--dry-run',
          '--json',
        ],
        { cwd, json: true },
      )
      expect(run.code).toBe(0)
      expect(JSON.parse(run.stdout).result.changes).toContainEqual(
        expect.objectContaining({ kind: 'added', identity: 'GET /ping#1' }),
      )
      expect(yield* readText(`${cwd}/${collection}`)).toBe(before)
      expect(Object.keys(yield* snapshot(cwd))).not.toContain('changes.json')
    }),
  120_000,
)

it.effect(
  'syncing the same collection twice gives identical bytes',
  () =>
    Effect.gen(function* () {
      const cwd = yield* prepared
      const original = yield* readText(`${cwd}/${collection}`)
      yield* writeFiles(cwd, { 'a.json': original, 'b.json': original })
      for (const name of ['a.json', 'b.json'])
        yield* runCommand(
          ['postman', 'sync', 'extended.json', '--collection', name],
          { cwd },
        )
      expect(yield* readText(`${cwd}/a.json`)).toBe(
        yield* readText(`${cwd}/b.json`),
      )
      expect(yield* readText(`${cwd}/a.json`)).not.toBe(original)
    }),
  120_000,
)

it.effect(
  'fails with exit 2 naming --collection when none is given and nothing can ask',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(['postman', 'sync', petstore], { cwd })
      expect(run.code).toBe(2)
      expect(run.stderr).toContain('--collection')
    }),
)

it.effect(
  'a collection file that does not exist exits 3 with a message naming it',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        ['postman', 'sync', petstore, '--collection', './missing.json'],
        { cwd },
      )
      expect(run.code).toBe(3)
      expect(run.stderr).toContain(
        'error: Cannot read ./missing.json: file not found. Check the path given for --collection.\n',
      )
      expect(run.stderr).not.toContain('Validating specification')
      expect(run.stderr).not.toMatch(/FileSystem|NotFound|readFile/)
      expect(yield* snapshot(cwd)).toEqual({})
    }),
)

it.effect(
  'an invalid collection fails with exit 1 naming the postman target',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, {
        'bad.json': '{"info":{"name":"x"},"item":"nope"}',
      })
      const run = yield* runCommand(
        ['postman', 'sync', petstore, '--collection', 'bad.json'],
        { cwd },
      )
      expect(run.code).toBe(1)
      expect(run.stderr).toMatch(/postman target failed/)
    }),
  120_000,
)

it.effect(
  'reports a collection that is too long to format',
  () =>
    Effect.gen(function* () {
      const cwd = yield* prepared
      const existing = JSON.parse(yield* readText(`${cwd}/${collection}`))
      // A script the sync keeps; it pushes the collection over the formatter's limit.
      const exec = [`// ${'x'.repeat(2_000_001)}`]
      existing.event = [{ listen: 'prerequest', script: { exec } }]
      yield* writeFiles(cwd, { [collection]: JSON.stringify(existing) })
      const run = yield* runCommand(
        ['postman', 'sync', 'extended.json', '--collection', collection],
        { cwd, json: true },
      )
      expect(run.code).toBe(0)
      expect(JSON.parse(run.stdout).result.diagnostics).toEqual([
        {
          code: 'FORMAT_SKIPPED_LARGE',
          severity: 'info',
          message:
            'Left 1 generated file unformatted because each is longer than 2,000,000 characters: collection.json.',
        },
      ])
      expect(yield* readText(`${cwd}/${collection}`)).toContain('"ping"')
    }),
  120_000,
)
