import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { ScalarAssetsService } from '../../src'

describe('Layer-owned immutable assets', () => {
  it.live(
    'expires failed reads immediately and retains concurrent successful inputs',
    () =>
      Effect.scoped(
        Effect.gen(function* () {
          const directory = yield* Effect.acquireRelease(
            Effect.promise(() =>
              mkdtemp(path.join(tmpdir(), 'specemit-asset-cache-')),
            ),
            (directory) =>
              Effect.promise(() =>
                rm(directory, { recursive: true, force: true }),
              ),
          )
          const filename = path.join(directory, 'asset.txt')
          const source = pathToFileURL(filename).href
          yield* Effect.gen(function* () {
            const assets = yield* ScalarAssetsService
            yield* assets
              .read(source)
              .pipe(Effect.catchTag('ArtifactWorkflowError', () => Effect.void))
            yield* Effect.promise(() => writeFile(filename, 'source-version-1'))
            expect(
              yield* Effect.all([assets.read(source), assets.read(source)], {
                concurrency: 2,
              }),
            ).toEqual(['source-version-1', 'source-version-1'])
            yield* Effect.promise(() => writeFile(filename, 'source-version-2'))
            expect(yield* assets.read(source)).toBe('source-version-1')
          }).pipe(Effect.provide(ScalarAssetsService.layer))
          expect(
            yield* Effect.gen(function* () {
              const assets = yield* ScalarAssetsService
              return yield* assets.read(source)
            }).pipe(Effect.provide(ScalarAssetsService.layer)),
          ).toBe('source-version-2')
        }),
      ),
  )
})
