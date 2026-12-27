/**
 * Spec for the platform seam: the same `convert` run through the Node and the
 * Bun file-system and path services writes identical paths and bytes, and the
 * Node and Bun platform Layers used by `bin.ts` provide every service the CLI
 * needs. (Running the built `dist/bin.js` under both runtimes is checked by the
 * build smoke test in the package README.)
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as HttpClient from 'effect/http/HttpClient'
import * as Path from 'effect/Path'
import * as Stdio from 'effect/Stdio'
import { platform as bunPlatform } from '../src/services/platform.bun'
import { platform as nodePlatform } from '../src/services/platform.node'
import { fixture, runCommand, snapshot, tempDir } from './support/harness'

it.effect(
  'the same command writes identical output through Node and Bun services',
  () =>
    Effect.gen(function* () {
      const cwd = yield* tempDir
      const args = (out: string) => [
        'convert',
        fixture('upload-docs-demo-v3.yaml'),
        '-o',
        out,
      ]
      const node = yield* runCommand(args('node-out'), {
        cwd,
        runtime: 'node',
      })
      const bun = yield* runCommand(args('bun-out'), { cwd, runtime: 'bun' })
      expect([node.code, bun.code]).toEqual([0, 0])
      const nodeFiles = yield* snapshot(`${cwd}/node-out`)
      const bunFiles = yield* snapshot(`${cwd}/bun-out`)
      expect(Object.keys(nodeFiles).length).toBeGreaterThan(0)
      expect(bunFiles).toEqual(nodeFiles)
    }),
)

it.effect.each([
  ['node', nodePlatform],
  ['bun', bunPlatform],
] as const)(
  'the %s platform Layer provides the CLI environment',
  ([, platform]) =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path
      yield* Stdio.Stdio
      yield* HttpClient.HttpClient
      expect(yield* fs.exists(path.resolve(fixture('petstore-v3.json')))).toBe(
        true,
      )
    }).pipe(Effect.provide(platform)),
)
