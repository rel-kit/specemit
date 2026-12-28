/** Types for the `InputStore` service. */
import type * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import type * as HttpClient from 'effect/http/HttpClient'
import type { CorpusEntry } from './corpus.types'
import type { InputUnavailable } from './validate.errors'

/** What the store's operations work with, captured once when the Layer is built. */
export interface InputStoreDeps {
  readonly fs: FileSystem.FileSystem
  readonly client: HttpClient.HttpClient
  /** Absolute cache folder, `<out>/corpus`. */
  readonly cache: string
  /** `--offline`: never download. */
  readonly offline: boolean
}

/** Obtains the input of a corpus entry. */
export interface InputStoreShape {
  /**
   * Make an entry's input available to the CLI.
   * @param entry - The corpus entry.
   * @returns The absolute path of the cached file, or the entry's URL when it is loaded by URL; fails with `InputUnavailable` when the download fails or `--offline` finds no cached file.
   * @remarks A cached, non-empty file is reused without touching the network.
   */
  readonly resolve: (
    entry: CorpusEntry,
  ) => Effect.Effect<string, InputUnavailable>
}
