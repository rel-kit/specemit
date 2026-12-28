/**
 * Spec for `specemit generate`: all five targets in one run with one
 * specification load and one manifest, a config-driven run with no prompts,
 * a config that asks for a target generate cannot plan yet, `--dry-run`, and
 * the exit-2 failures that name what to pass when nothing can ask.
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

/** These specs run real generators (and sometimes `tsc`), so the limit is explicit and generous: 300 s per test. */
vi.setConfig({ testTimeout: 300_000 })

const petstore = fixture('petstore-v3.json')

/** `-t` flags for every target `generate` can plan. */
const allTargets = ['sdk', 'scalar', 'postman', 'mcp', 'openapi'].flatMap(
  (name) => ['-t', name],
)

/**
 * Top-level folders of a snapshot.
 * @param files - File contents by path.
 * @returns Their names, sorted.
 */
const folders = (files: Readonly<Record<string, string>>) =>
  [...new Set(Object.keys(files).map((path) => path.split('/')[0]))].sort()

it.effect(
  'generates all five targets with one load and one manifest',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const url = 'https://example.test/openapi.json'
      const run = yield* runCommand(
        ['generate', url, ...allTargets, '-o', 'out', '--json'],
        {
          cwd,
          json: true,
          http: { [url]: { body: yield* readText(petstore) } },
        },
      )
      expect(run.code).toBe(0)
      expect(run.requests).toHaveLength(1)
      const files = yield* snapshot(`${cwd}/out`)
      expect(folders(files)).toEqual([
        'mcp',
        'openapi',
        'postman',
        'scalar',
        'sdk',
        'specemit.manifest.json',
      ])
      const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
      expect(Object.keys(manifest.targets)).toEqual([
        'mcp',
        'openapi',
        'postman',
        'scalar',
        'sdk',
      ])
      for (const [name, target] of Object.entries<{
        files: Array<{ path: string }>
      }>(manifest.targets))
        for (const file of target.files)
          expect(files[`${name}/${file.path}`]).toBeDefined()
      const result = JSON.parse(run.stdout).result
      expect(
        result.targets.map((t: { target: string }) => t.target).sort(),
      ).toEqual(['mcp', 'openapi', 'postman', 'scalar', 'sdk'])
    }),
  240_000,
)

it.effect(
  'a config file drives the run with no prompts',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, {
        'specemit.config.json': JSON.stringify({
          input: petstore,
          out: 'gen',
          targets: ['scalar', 'postman', 'openapi'],
          scalar: { server: false },
          postman: { folders: 'paths' },
          openapi: { format: 'json' },
        }),
      })
      const run = yield* runCommand(['generate'], { cwd })
      expect(run.code).toBe(0)
      const files = yield* snapshot(`${cwd}/gen`)
      expect(folders(files)).toEqual([
        'openapi',
        'postman',
        'scalar',
        'specemit.manifest.json',
      ])
      expect(Object.keys(files)).not.toContain('scalar/server.ts')
      expect(Object.keys(files)).not.toContain('openapi/openapi.yaml')
      const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
      expect(manifest.targets.postman.options.folders).toBe('paths')
    }),
  240_000,
)

it.effect(
  'without a terminal a missing input or target list exits 2 naming what to pass',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const noInput = yield* runCommand(['generate', '-t', 'sdk'], { cwd })
      expect(noInput.code).toBe(2)
      expect(noInput.stderr).toContain('<spec>')
      expect(noInput.stderr).toContain('"input"')
      const noTargets = yield* runCommand(['generate', petstore], { cwd })
      expect(noTargets.code).toBe(2)
      expect(noTargets.stderr).toContain('--target')
      expect(noTargets.stderr).toContain('"targets"')
      const bare = yield* runCommand([], { cwd })
      expect(bare.code).toBe(2)
      expect(bare.stderr).toContain('<spec>')
      expect(yield* snapshot(cwd)).toEqual({})
    }),
)

it.effect(
  'a config that asks for docs generates it with the other targets',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* writeFiles(cwd, {
        'specemit.config.json': JSON.stringify({
          input: petstore,
          targets: ['sdk', 'docs'],
        }),
      })
      const run = yield* runCommand(['generate'], { cwd })
      expect(run.code).toBe(0)
      const files = yield* snapshot(`${cwd}/specemit`)
      expect(Object.keys(files)).toContain('docs/reference/index.mdx')
      expect(Object.keys(files)).toContain('sdk/package.json')
    }),
)

it.effect(
  '--dry-run lists the files and writes nothing',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const run = yield* runCommand(
        [
          'generate',
          petstore,
          '-t',
          'openapi',
          '-t',
          'postman',
          '--dry-run',
          '-o',
          'out',
        ],
        { cwd },
      )
      expect(run.code).toBe(0)
      expect(run.stdout).toContain('+ openapi/openapi.json')
      expect(yield* snapshot(cwd)).toEqual({})
    }),
  120_000,
)
