/**
 * Types of the corpus manifest, derived from the schemas in
 * `corpus.schemas.ts` so the decoded manifest and the code that reads it
 * cannot drift apart. `EntryFilter` is the part of the command-line flags that
 * `selectEntries` needs to choose what a run covers.
 */
import type { CorpusEntry, Group, SmokeCall } from './corpus.schemas'

/** Corpus section: `ksa`, `world` or `postman`. */
export type Group = typeof Group.Type

/** A live call through a generated SDK. */
export type SmokeCall = typeof SmokeCall.Type

/** One specification or collection of the corpus. */
export type CorpusEntry = typeof CorpusEntry.Type

/** Which entries a run covers. */
export interface EntryFilter {
  /** Regular expression source matched against entry names; `undefined` keeps all. */
  readonly only: string | undefined
  /** Keep one section only; `undefined` keeps all. */
  readonly group: Group | undefined
  /** Leave out entries marked `heavy`. */
  readonly skipHeavy: boolean
}
