/**
 * Node-versus-Bun parity for SDK generation over every approved positive
 * parity entry (`test/parity/parityEntries.ts`): each entry is generated with
 * `makeGeneratorLive(NodeGeneratorPlatform)` and with the Bun `GeneratorLive`
 * into separate scoped folders, and the written trees and in-memory artifacts
 * must have the same paths and bytes. Folders are removed with the scope.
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

/** Built once and shared by every Node run in this file. */
const NodeGeneratorLive = makeGeneratorLive(NodeGeneratorPlatform)

describe('Node versus Bun SDK parity', () => {
  for (const entry of positiveParityEntries) {
    it.live(
      `${entry.id}: same paths and bytes on Node and Bun services`,
      () =>
        Effect.gen(function* () {
          const fs = yield* FileSystem.FileSystem
          const path = yield* Path.Path
          const root = yield* fs.makeTempDirectoryScoped({
            prefix: `specemit-parity-${entry.id}-`,
          })
          const [node] = yield* generateSdk(
            entry.userConfig,
            entry.fixture,
            path.join(root, 'node'),
            NodeGeneratorLive,
          )
          const [bun] = yield* generateSdk(
            entry.userConfig,
            entry.fixture,
            path.join(root, 'bun'),
            GeneratorLive,
          )
          const nodeTree = yield* readTree(path.join(root, 'node'))
          expect(nodeTree.length).toBeGreaterThan(0)
          expect(nodeTree).toEqual(yield* readTree(path.join(root, 'bun')))
          expect(toEntries(node?.generatedArtifacts ?? [])).toEqual(
            toEntries(bun?.generatedArtifacts ?? []),
          )
          expect(node?.issues ?? []).toEqual(bun?.issues ?? [])
        }).pipe(Effect.scoped, Effect.provide(NodeGeneratorPlatform)),
      120_000,
    )
  }
})
