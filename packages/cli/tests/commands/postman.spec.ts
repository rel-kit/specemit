/**
 * Spec for `specemit postman`: the collection validates against the bundled
 * Postman schema, each option changes the output (`--folders`,
 * `--request-names`, `--examples`, `--include-auth`), options are recorded in
 * the manifest under the CLI's names, and values outside the allowed set exit 2.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { validatePostmanCollection } from '@specemit/sdk-generator-postman/generator/artifact-workflows/postman-input'
import { fixture, runCommand, snapshot, tempDir } from '../support/harness'

/** These specs run real generators (and sometimes `tsc`), so the limit is explicit and generous: 180 s per test. */
vi.setConfig({ testTimeout: 180_000 })

const petstore = fixture('petstore-v3.json')

/** The single collection file and its parsed JSON from a run into `out`. */
const collectionOf = (files: Readonly<Record<string, string>>) => {
  const path = Object.keys(files).find((file) =>
    file.endsWith('.postman_collection.json'),
  )
  return { path, json: JSON.parse(files[path ?? ''] ?? '{}') }
}

it.effect('writes a collection that passes the bundled Postman schema', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['postman', petstore, '-o', 'out'], { cwd })
    expect(run.code).toBe(0)
    const files = yield* snapshot(`${cwd}/out`)
    const { path, json } = collectionOf(files)
    expect(path).toBe(
      'postman/swagger-petstore---openapi-3-0.postman_collection.json',
    )
    expect(validatePostmanCollection(json)).toMatch(/^2\./)
    const manifest = JSON.parse(files['specemit.manifest.json'] ?? '{}')
    expect(manifest.targets.postman.options).toEqual({
      folders: 'tags',
      requestNames: 'fallback',
      examples: 'example',
      includeAuth: false,
    })
  }),
)

it.effect(
  '--folders paths groups requests differently from tags',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      yield* runCommand(['postman', petstore, '-o', 'tags'], { cwd })
      yield* runCommand(
        ['postman', petstore, '--folders', 'paths', '-o', 'paths'],
        { cwd },
      )
      const text = (dir: string) =>
        Effect.map(snapshot(`${cwd}/${dir}`), (files) =>
          JSON.stringify(collectionOf(files).json.item),
        )
      expect(yield* text('paths')).not.toBe(yield* text('tags'))
      const manifest = JSON.parse(
        (yield* snapshot(`${cwd}/paths`))['specemit.manifest.json'] ?? '{}',
      )
      expect(manifest.targets.postman.options.folders).toBe('paths')
    }),
  120_000,
)

it.effect(
  'request naming, example source and auth info change the collection',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const variants = [
        ['base', []],
        ['url', ['--request-names', 'url']],
        ['schema', ['--examples', 'schema']],
        ['auth', ['--include-auth']],
      ] as const
      for (const [name, flags] of variants)
        yield* runCommand(['postman', petstore, ...flags, '-o', name], { cwd })
      const text = (name: string) =>
        Effect.map(snapshot(`${cwd}/${name}`), (files) =>
          JSON.stringify(collectionOf(files).json),
        )
      const base = yield* text('base')
      for (const name of ['url', 'schema', 'auth'])
        expect(yield* text(name)).not.toBe(base)
      const manifest = JSON.parse(
        (yield* snapshot(`${cwd}/auth`))['specemit.manifest.json'] ?? '{}',
      )
      expect(manifest.targets.postman.options.includeAuth).toBe(true)
    }),
  240_000,
)

it.effect('rejects a folder strategy outside the allowed set with exit 2', () =>
  Effect.gen(function* () {
    const cwd = yield* tempDir
    const run = yield* runCommand(['postman', petstore, '--folders', 'tree'], {
      cwd,
    })
    expect(run.code).toBe(2)
    expect(run.stderr).toMatch(/tags/)
  }),
)
