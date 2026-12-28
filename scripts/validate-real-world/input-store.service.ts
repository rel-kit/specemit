/**
 * The `InputStore` service: the download cache of corpus inputs, kept in
 * `<out>/corpus/` so a rerun (and `--offline`) needs no network. A missing
 * input is downloaded to a `.part` file and renamed into place, so an
 * interrupted or timed-out download never leaves a truncated file that a
 * later run would trust. An entry marked `fetch: "url"` is not downloaded at
 * all: its address is handed to the CLI. Every failure becomes
 * `InputUnavailable`; the workflow records it against the entry and goes on.
 */
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as HttpClient from 'effect/http/HttpClient'
import * as HttpClientResponse from 'effect/http/HttpClientResponse'
import type { CorpusEntry } from './corpus.types'
import type { InputStoreDeps, InputStoreShape } from './input-store.types'
import { RunSettings } from './run-settings.service'
import { InputUnavailable } from './validate.errors'
export type * from './input-store.types'

/** Longest a single download may take. */
const downloadTimeout = '120 seconds'

/**
 * The cache file extension for an address; the CLI reads the format from it.
 * @param url - The entry's address.
 * @returns `yaml` for `.yaml` and `.yml` addresses, otherwise `json`.
 */
const inputExtension = (url: string): 'yaml' | 'json' =>
  /\.ya?ml$/.test(new URL(url).pathname) ? 'yaml' : 'json'

/**
 * Whether a usable copy is cached.
 * @param deps - The store's file system.
 * @param file - The cache path.
 * @returns `true` for an existing, non-empty file; an unreadable path counts as absent.
 */
const cached = (deps: InputStoreDeps, file: string) =>
  deps.fs.stat(file).pipe(
    Effect.map((info) => Number(info.size) > 0),
    Effect.orElseSucceed(() => false),
  )

/**
 * Download an entry into the cache.
 * @param deps - The store's file system, HTTP client and cache folder.
 * @param entry - The corpus entry.
 * @param file - The cache path to create.
 * @returns The number of bytes written; fails with `InputUnavailable` on an HTTP, network or file error and after two minutes.
 */
const download = Effect.fn('InputStore.download')(
  function* (deps: InputStoreDeps, entry: CorpusEntry, file: string) {
    yield* deps.fs.makeDirectory(deps.cache, { recursive: true })
    const response = yield* deps.client.get(entry.url)
    const body = yield* HttpClientResponse.filterStatusOk(response)
    const bytes = new Uint8Array(yield* body.arrayBuffer)
    // Written beside the target and renamed, so a cut-off download is never trusted later.
    yield* deps.fs.writeFile(`${file}.part`, bytes)
    yield* deps.fs.rename(`${file}.part`, file)
    return bytes.byteLength
  },
  (effect, _deps, entry) =>
    effect.pipe(
      Effect.timeout(downloadTimeout),
      Effect.mapError(
        (error) =>
          new InputUnavailable({
            entry: entry.name,
            url: entry.url,
            detail: error.message,
          }),
      ),
    ),
)

/**
 * Make an entry's input available: its URL, its cached file or a fresh download.
 * @param deps - The store's dependencies.
 * @param entry - The corpus entry.
 * @returns The path or URL to hand to the CLI; fails with `InputUnavailable`.
 */
const resolveInput = Effect.fn('InputStore.resolve')(function* (
  deps: InputStoreDeps,
  entry: CorpusEntry,
) {
  if (entry.fetch === 'url') return entry.url
  const file = path.join(
    deps.cache,
    `${entry.name}.${inputExtension(entry.url)}`,
  )
  if (yield* cached(deps, file)) return file
  if (deps.offline)
    return yield* new InputUnavailable({
      entry: entry.name,
      url: entry.url,
      detail: `${file} is not cached and --offline is set`,
    })
  const bytes = yield* download(deps, entry, file)
  yield* Effect.logInfo('input downloaded').pipe(
    Effect.annotateLogs({ entry: entry.name, bytes }),
  )
  return file
})

/** Caches and resolves corpus inputs. */
export class InputStore extends Context.Service<InputStore, InputStoreShape>()(
  'specemit/real-world/InputStore',
) {
  /** Capture the file system, the HTTP client and the cache folder once. */
  static readonly make = Effect.gen(function* () {
    const settings = yield* RunSettings
    const deps: InputStoreDeps = {
      fs: yield* FileSystem.FileSystem,
      client: yield* HttpClient.HttpClient,
      cache: path.join(settings.outDir, 'corpus'),
      offline: settings.flags.offline,
    }
    return InputStore.of({ resolve: (entry) => resolveInput(deps, entry) })
  })

  /** The live Layer; needs `RunSettings`, `FileSystem` and an `HttpClient`. */
  static readonly layer = Layer.effect(this, this.make)
}
