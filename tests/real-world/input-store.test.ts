/**
 * Tests the live `InputStore` Layer against a real temporary folder and a
 * scripted HTTP client, so the cache rules are proven without the network: a
 * download lands in `<out>/corpus/` under the right extension and is reused, a
 * failed download leaves nothing behind and becomes `InputUnavailable`,
 * `--offline` never calls the client, and a `fetch: "url"` entry is handed
 * over as its URL.
 */
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import { describe, expect, test } from 'bun:test'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Logger from 'effect/Logger'
import * as HttpClient from 'effect/http/HttpClient'
import * as HttpClientResponse from 'effect/http/HttpClientResponse'
import type { CorpusEntry } from '../../scripts/validate-real-world/corpus.types'
import { defaultFlags } from '../../scripts/validate-real-world/flags'
import { InputStore } from '../../scripts/validate-real-world/input-store.service'
import {
  RunSettings,
  settingsFor,
} from '../../scripts/validate-real-world/run-settings.service'

const yamlEntry: CorpusEntry = {
  name: 'tabby',
  group: 'ksa',
  url: 'https://example.com/openapi.yaml',
}

/**
 * Resolve entries through the live store in a temporary results folder.
 * @param status - The HTTP status the scripted client answers with.
 * @param offline - Whether `--offline` is set.
 * @param entries - The entries to resolve, in order; a failure is returned as its message.
 * @returns What each entry resolved to (relative to the folder), the number of HTTP requests and the cached file names.
 */
const resolveAll = (
  status: number,
  offline: boolean,
  entries: ReadonlyArray<CorpusEntry>,
) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const out = yield* fs.makeTempDirectoryScoped({ prefix: 'real-world-in-' })
    let requests = 0
    const client = HttpClient.make((request) => {
      requests += 1
      const response = new Response('openapi: 3.1.0\n', { status })
      return Effect.succeed(HttpClientResponse.fromWeb(request, response))
    })
    const store = InputStore.layer.pipe(
      Layer.provide(Layer.succeed(HttpClient.HttpClient, client)),
      Layer.provide(
        Layer.succeed(
          RunSettings,
          RunSettings.of(settingsFor({ ...defaultFlags, offline, out })),
        ),
      ),
    )
    const resolved = yield* Effect.forEach(entries, (entry) =>
      InputStore.use((inputs) => inputs.resolve(entry)).pipe(
        Effect.map((location) => location.replace(out, '<out>')),
        Effect.catch((error) => Effect.succeed(error.message)),
      ),
    ).pipe(Effect.provide(store))
    const files = yield* fs
      .readDirectory(`${out}/corpus`)
      .pipe(Effect.orElseSucceed(() => []))
    return { resolved, requests, files }
  }).pipe(
    Effect.scoped,
    Effect.provide(Layer.merge(BunFileSystem.layer, Logger.layer([]))),
    Effect.runPromise,
  )

describe('input store', () => {
  test('downloads once, then reuses the cached file', async () => {
    const result = await resolveAll(200, false, [yamlEntry, yamlEntry])
    expect(result.resolved).toEqual([
      '<out>/corpus/tabby.yaml',
      '<out>/corpus/tabby.yaml',
    ])
    expect(result.requests).toBe(1)
    expect(result.files).toEqual(['tabby.yaml'])
  })

  test('a failed download is InputUnavailable and caches nothing', async () => {
    const result = await resolveAll(404, false, [yamlEntry])
    expect(result.resolved[0]).toContain('No input for tabby')
    expect(result.resolved[0]).toContain('404')
    expect(result.files).toEqual([])
  })

  test('--offline never downloads', async () => {
    const result = await resolveAll(200, true, [yamlEntry])
    expect(result.resolved[0]).toContain('--offline is set')
    expect(result.requests).toBe(0)
  })

  test('a fetch: "url" entry is handed over as its URL', async () => {
    const entry: CorpusEntry = { ...yamlEntry, fetch: 'url' }
    const result = await resolveAll(200, true, [entry])
    expect(result.resolved).toEqual([entry.url])
    expect(result.requests).toBe(0)
  })
})
