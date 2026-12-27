/**
 * `createClientFromCanonicalProgram` with a caller-provided generator: run
 * over `makeGeneratorLive(NodeGeneratorPlatform)` it writes the same files as
 * the default (which builds the Bun `GeneratorLive` itself), and a generator
 * reading from a relocated asset root that lacks a template makes it fail,
 * which proves the caller's generator, not the default, did the work.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Path from 'effect/Path'
import { createClientFromCanonicalProgram } from '@specemit/sdk-generator-core'
import { makeGeneratorLive } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorRuntime'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { copyAssetRoot, rootGenerators } from './asset-root.harness'
import { loadCanonical, readTree } from './platform-harness'

/**
 * The documentation preview's options, writing into one folder.
 * @param path - Output folder.
 * @returns Client options accepted by the canonical entry point.
 */
const optionsFor = (path: string) => ({
  client: 'fetch' as const,
  includeTests: false,
  output: { format: false as const, lint: false as const, path },
  outputLanguage: 'typescript' as const,
  package: { name: '@demo/canonical-entry-sdk', private: true },
})

describe('createClientFromCanonicalProgram with a caller generator', () => {
  it.live(
    'generates through Node layers with the same output as the Bun default',
    () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem
        const path = yield* Path.Path
        const work = yield* fs.makeTempDirectoryScoped({
          prefix: 'specemit-canonical-entry-',
        })
        const canonical = yield* loadCanonical('petstore-v3.json')
        const [node] = yield* createClientFromCanonicalProgram(
          canonical,
          optionsFor(path.join(work, 'node')),
        ).pipe(Effect.provide(makeGeneratorLive(NodeGeneratorPlatform)))
        yield* createClientFromCanonicalProgram(
          canonical,
          optionsFor(path.join(work, 'bun')),
        )
        expect(node?.generatedArtifacts?.length).toBeGreaterThan(10)
        const nodeTree = yield* readTree(path.join(work, 'node'))
        expect(nodeTree.length).toBeGreaterThan(10)
        expect(nodeTree).toEqual(yield* readTree(path.join(work, 'bun')))

        const root = path.join(work, 'assets')
        yield* copyAssetRoot(root)
        yield* fs.remove(path.join(root, 'sdk/client.hbs'))
        const error = yield* createClientFromCanonicalProgram(
          canonical,
          optionsFor(path.join(work, 'relocated')),
        ).pipe(Effect.provide(rootGenerators(root).sdk), Effect.flip)
        expect(String(error.message)).toContain('sdk/client.hbs')
      }).pipe(Effect.scoped, Effect.provide(NodeGeneratorPlatform)),
    120_000,
  )
})
