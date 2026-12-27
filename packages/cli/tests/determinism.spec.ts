/**
 * Determinism spec: `specemit generate` over every target gives
 * byte-identical files and manifest for identical input, whether it runs
 * twice into one folder (the second run writes nothing), twice into separate
 * folders, or from two different working directories, and the manifest holds
 * no absolute path, timestamp or machine-specific value. It runs the petstore
 * fixture and the expanded petstore, whose Postman examples were random
 * before the generator seeded its faker.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { fixture, runCommand, snapshot, tempDir } from './support/harness'

/** These specs run real generators (and sometimes `tsc`), so the limit is explicit and generous: 600 s per test. */
vi.setConfig({ testTimeout: 600_000 })

/** Every target `generate` can plan. */
const allTargets = [
  '-t',
  'sdk',
  '-t',
  'scalar',
  '-t',
  'postman',
  '-t',
  'mcp',
  '-t',
  'openapi',
]

/** Fixtures the spec generates from. */
const fixtures = ['petstore-v3.json', 'petstore-expanded-v3.json'] as const

it.effect.each(fixtures)(
  'two runs into separate folders and working directories give identical trees (%s)',
  (name) =>
    Effect.gen(function* () {
      const first = yield* tempDir
      const second = yield* tempDir
      const args = ['generate', fixture(name), ...allTargets, '-o', 'out']
      expect((yield* runCommand(args, { cwd: first })).code).toBe(0)
      expect((yield* runCommand(args, { cwd: second })).code).toBe(0)
      const a = yield* snapshot(`${first}/out`)
      const b = yield* snapshot(`${second}/out`)
      expect(Object.keys(a).length).toBeGreaterThan(50)
      expect(b).toEqual(a)
    }),
  480_000,
)

it.effect.each(fixtures)(
  'a repeat run into the same folder writes nothing and changes nothing (%s)',
  (name) =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const args = [
        'generate',
        fixture(name),
        ...allTargets,
        '-o',
        'out',
        '--json',
      ]
      yield* runCommand(args, { cwd, json: true })
      const before = yield* snapshot(`${cwd}/out`)
      const again = yield* runCommand(args, { cwd, json: true })
      expect(JSON.parse(again.stdout).result.written).toBe(false)
      expect(yield* snapshot(`${cwd}/out`)).toEqual(before)
    }),
  480_000,
)

it.effect(
  'the manifest holds no timestamp, absolute path or machine value',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* runCommand(
        ['generate', fixture('petstore-v3.json'), ...allTargets, '-o', 'out'],
        { cwd },
      )
      const manifest =
        (yield* snapshot(`${cwd}/out`))['specemit.manifest.json'] ?? ''
      expect(manifest).not.toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:/)
      expect(manifest).not.toContain(cwd)
      expect(manifest).not.toMatch(/"\/|\/Users\/|\/tmp\/|\/home\/|[A-Z]:\\\\/)
      expect(manifest.endsWith('}\n')).toBe(true)
    }),
  240_000,
)
