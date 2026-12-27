/**
 * Proves SDK generation runs on Node platform services: the petstore v3
 * fixture is generated through `makeGeneratorLive(NodeGeneratorPlatform)` into
 * a scoped temporary folder written by the Node file system, and the written
 * tree and in-memory artifacts match the Bun `GeneratorLive` default byte for
 * byte. Temporary folders are removed when the test scope closes.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Path from 'effect/Path'
import {
  GeneratorLive,
  makeGeneratorLive,
} from '@specemit/sdk-generator-core/generator/effect-core/GeneratorRuntime'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { positiveParityEntries } from '../../test/parity/parityEntries'
import { generateSdk, readTree, toEntries } from './platform-harness'

/** The approved petstore v3 fetch entry. */
const petstore = positiveParityEntries.find((entry) => entry.id === 'v3-fetch')!

describe('SDK generation through Node layers', () => {
  it.live(
    'writes the petstore v3 SDK with Node services, identical to the Bun default',
    () =>
      Effect.gen(function* () {
        const fs = yield* FileSystem.FileSystem
        const path = yield* Path.Path
        const root = yield* fs.makeTempDirectoryScoped({
          prefix: 'specemit-node-sdk-',
        })
        const nodeOutput = path.join(root, 'node')
        const bunOutput = path.join(root, 'bun')
        const [nodeClient] = yield* generateSdk(
          petstore.userConfig,
          petstore.fixture,
          nodeOutput,
          makeGeneratorLive(NodeGeneratorPlatform),
        )
        const [bunClient] = yield* generateSdk(
          petstore.userConfig,
          petstore.fixture,
          bunOutput,
          GeneratorLive,
        )
        const nodeTree = yield* readTree(nodeOutput)
        expect(nodeTree.map((entry) => entry.path)).toContain('index.ts')
        expect(nodeTree.length).toBeGreaterThan(10)
        expect(nodeTree).toEqual(yield* readTree(bunOutput))
        expect(toEntries(nodeClient?.generatedArtifacts ?? [])).toEqual(
          toEntries(bunClient?.generatedArtifacts ?? []),
        )
        expect(nodeClient?.services.length).toBe(bunClient?.services.length)
      }).pipe(Effect.scoped, Effect.provide(NodeGeneratorPlatform)),
    120_000,
  )
})
