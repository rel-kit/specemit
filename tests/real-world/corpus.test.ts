/**
 * Tests the corpus manifest and its selection. The checked-in `corpus.json`
 * must decode, hold the 42 entries of the manual validation with unique
 * names, and carry the per-entry switches the runner depends on; doctored
 * manifests (a repeated name, an unexplained `skipVerify`, a bad group) must
 * be rejected; and `--only`, `--group` and `--skip-heavy` must select what
 * they say. Reads one local file; no network.
 */
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import { describe, expect, test } from 'bun:test'
import * as Effect from 'effect/Effect'
import {
  decodeCorpus,
  loadCorpus,
  selectEntries,
} from '../../scripts/validate-real-world/corpus'
import type { EntryFilter } from '../../scripts/validate-real-world/corpus.types'

const corpus = await Effect.runPromise(
  loadCorpus().pipe(Effect.provide(BunFileSystem.layer)),
)

/** Everything selected: no filter. */
const all: EntryFilter = {
  only: undefined,
  group: undefined,
  skipHeavy: false,
}

/**
 * A one-entry manifest with extra members.
 * @param extra - Members merged into the entry.
 * @returns Manifest JSON text.
 */
const manifest = (...extra: ReadonlyArray<Record<string, string | boolean>>) =>
  JSON.stringify({
    entries: extra.map((members) => ({
      name: 'a',
      group: 'world',
      url: 'https://example.com/a.json',
      ...members,
    })),
  })

/**
 * The error message of a manifest that must not decode.
 * @param text - Manifest JSON text.
 * @returns The `CorpusInvalid` message.
 */
const rejection = (text: string) =>
  Effect.runPromise(
    decodeCorpus(text).pipe(
      Effect.flip,
      Effect.map((error) => error.message),
    ),
  )

describe('corpus manifest', () => {
  test('decodes with 42 unique names', () => {
    const names = corpus.map((entry) => entry.name)
    expect(names).toHaveLength(42)
    expect(new Set(names).size).toBe(42)
  })

  test('carries the per-entry switches', () => {
    const named = (name: string) => corpus.find((entry) => entry.name === name)
    expect(named('spotify')?.fetch).toBe('url')
    expect(named('github')?.mcp).toEqual(['--tag', 'issues', '--tag', 'pulls'])
    // Cloudflare's SDK is type-checked since the batched check (issue #31).
    expect(named('cloudflare')?.skipVerify).toBeUndefined()
    expect(named('cloudflare')?.mcp).toEqual(['--tag', 'R2 Bucket'])
    expect(named('pokeapi')?.smoke?.input).toEqual({ limit: 2 })
    expect(corpus.filter((entry) => entry.heavy === true)).toHaveLength(15)
  })

  test('rejects a repeated name', async () => {
    expect(await rejection(manifest({}, {}))).toContain('duplicate names: a')
  })

  test('rejects skipVerify without a reason', async () => {
    expect(await rejection(manifest({ skipVerify: true }))).toContain(
      'skipVerify without a reason: a',
    )
  })

  test('rejects an unknown group and text that is not JSON', async () => {
    expect(await rejection(manifest({ group: 'mars' }))).toContain('invalid')
    expect(await rejection('not json')).toContain('invalid')
  })
})

describe('entry selection', () => {
  const select = (filter: Partial<EntryFilter>) =>
    Effect.runPromise(selectEntries(corpus, { ...all, ...filter }))

  test('--skip-heavy leaves the 27 light entries', async () => {
    expect(await select({ skipHeavy: true })).toHaveLength(27)
  })

  test('--group and --only narrow by section and name', async () => {
    const postman = await select({ group: 'postman' })
    expect(postman.every((entry) => entry.group === 'postman')).toBe(true)
    expect(postman).toHaveLength(8)
    const pets = await select({ only: '^petstore' })
    expect(pets.map((entry) => entry.name)).toEqual(['petstore3', 'petstore2'])
  })

  test('fails when nothing matches', async () => {
    const error = await Effect.runPromise(
      selectEntries(corpus, { ...all, only: 'nothing-here' }).pipe(Effect.flip),
    )
    expect(error._tag).toBe('RealWorld.NothingSelected')
    expect(error.message).toContain('--only nothing-here')
  })
})
