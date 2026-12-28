/**
 * Loads and filters the corpus. `decodeCorpus` validates a manifest value
 * against the schema and rejects repeated names (the name is the cache file
 * and output folder, so two entries with one name would overwrite each
 * other); `loadCorpus` applies it to the checked-in `corpus.json`;
 * `selectEntries` applies `--only`, `--group` and `--skip-heavy`. All three
 * decode and select without I/O; only `loadCorpus` reads the file system.
 */
import path from 'node:path'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Schema from 'effect/Schema'
import { Corpus } from './corpus.schemas'
import type { CorpusEntry, EntryFilter } from './corpus.types'
import { CorpusInvalid, NothingSelected } from './validate.errors'
export type * from './corpus.types'

/**
 * Names that occur more than once.
 * @param entries - The decoded entries.
 * @returns Each repeated name once, in manifest order.
 */
const duplicateNames = (
  entries: ReadonlyArray<CorpusEntry>,
): ReadonlyArray<string> => {
  const names = entries.map((entry) => entry.name)
  return [...new Set(names.filter((name, at) => names.indexOf(name) !== at))]
}

/**
 * Entries that set `skipVerify` without saying why.
 * @param entries - The decoded entries.
 * @returns Their names.
 */
const unexplainedSkips = (
  entries: ReadonlyArray<CorpusEntry>,
): ReadonlyArray<string> =>
  entries
    .filter((entry) => entry.skipVerify === true && entry.reason === undefined)
    .map((entry) => entry.name)

/** The manifest as stored: JSON text decoded straight into the corpus. */
const CorpusFile = Schema.fromJsonString(Corpus)

/** The checked-in manifest, beside this module. */
const manifestPath = path.join(import.meta.dirname, 'corpus.json')

/**
 * Decode manifest text and check the rules the schema cannot express.
 * @param text - The JSON text of a manifest.
 * @returns The entries in manifest order; fails with `CorpusInvalid` naming the problem.
 */
export const decodeCorpus = Effect.fn('RealWorld.decodeCorpus')(function* (
  text: string,
) {
  const corpus = yield* Schema.decodeUnknownEffect(CorpusFile)(text).pipe(
    Effect.mapError((error) => new CorpusInvalid({ detail: error.message })),
  )
  const duplicates = duplicateNames(corpus.entries)
  if (duplicates.length > 0)
    return yield* new CorpusInvalid({
      detail: `duplicate names: ${duplicates.join(', ')}`,
    })
  const unexplained = unexplainedSkips(corpus.entries)
  if (unexplained.length > 0)
    return yield* new CorpusInvalid({
      detail: `skipVerify without a reason: ${unexplained.join(', ')}`,
    })
  return corpus.entries
})

/**
 * Read and decode the checked-in manifest.
 * @returns Every corpus entry; fails with `CorpusInvalid` when the file is unreadable or wrong. Needs `FileSystem`.
 */
export const loadCorpus = Effect.fn('RealWorld.loadCorpus')(function* () {
  const fs = yield* FileSystem.FileSystem
  const text = yield* fs
    .readFileString(manifestPath)
    .pipe(
      Effect.mapError((error) => new CorpusInvalid({ detail: error.message })),
    )
  return yield* decodeCorpus(text)
})

/**
 * Describe a filter for the "nothing selected" message.
 * @param filter - The filters in effect.
 * @returns The flags as they would be typed.
 */
const describeFilter = (filter: EntryFilter): string =>
  [
    filter.only === undefined ? '' : `--only ${filter.only}`,
    filter.group === undefined ? '' : `--group ${filter.group}`,
    filter.skipHeavy ? '--skip-heavy' : '',
  ]
    .filter((part) => part !== '')
    .join(' ') || 'the corpus'

/**
 * Choose the entries a run covers.
 * @param entries - The whole corpus.
 * @param filter - `--only`, `--group` and `--skip-heavy`; `only` must already be a valid regular expression.
 * @returns The matching entries in manifest order; fails with `NothingSelected` when none match.
 */
export const selectEntries = Effect.fn('RealWorld.selectEntries')(function* (
  entries: ReadonlyArray<CorpusEntry>,
  filter: EntryFilter,
) {
  const pattern =
    filter.only === undefined ? undefined : new RegExp(filter.only)
  const selected = entries.filter(
    (entry) =>
      (pattern === undefined || pattern.test(entry.name)) &&
      (filter.group === undefined || entry.group === filter.group) &&
      !(filter.skipHeavy && entry.heavy === true),
  )
  if (selected.length === 0)
    return yield* new NothingSelected({ filter: describeFilter(filter) })
  return selected
})
