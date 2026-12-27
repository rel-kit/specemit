/**
 * Proves MCP and Scalar generation run on Node platform services:
 * `makeMcpLive(NodeGeneratorPlatform)` and `makeScalarLive(NodeGeneratorPlatform)`
 * render, verify (Node child process running `tsc`) and package the petstore v3
 * contract, and their files match the Bun defaults (`generateMcp`,
 * `generateScalarReference`) byte for byte.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import {
  generateMcp,
  makeMcpLive,
  McpGenerationService,
} from '@specemit/sdk-generator-mcp'
import { ScalarGenerationService } from '@specemit/sdk-generator-scalar'
import {
  generateScalarReference,
  makeScalarLive,
} from '../../src/generator/artifact-workflows/scalar'
import type { CanonicalOpenApi } from '../../src/generator/artifact-workflows/types'
import { loadCanonical, toEntries } from './platform-harness'

/**
 * Generate the MCP project with the Node composition.
 * @param canonical - Accepted canonical contract.
 * @returns A lazy MCP artifact built with Node verification and SDK services.
 */
const nodeMcp = (canonical: CanonicalOpenApi) =>
  Effect.gen(function* () {
    const mcp = yield* McpGenerationService
    return yield* mcp.generate(canonical)
  }).pipe(Effect.provide(makeMcpLive(NodeGeneratorPlatform)))

/**
 * Generate the Scalar reference with the Node composition.
 * @param canonical - Accepted canonical contract.
 * @returns A lazy Scalar artifact verified through a Node child process.
 */
const nodeScalar = (canonical: CanonicalOpenApi) =>
  Effect.gen(function* () {
    const scalar = yield* ScalarGenerationService
    return yield* scalar.generate(canonical)
  }).pipe(Effect.provide(makeScalarLive(NodeGeneratorPlatform)))

describe('MCP and Scalar generation through Node layers', () => {
  it.live(
    'generates the petstore v3 MCP project identically on Node and Bun services',
    () =>
      Effect.gen(function* () {
        const canonical = yield* loadCanonical('petstore-v3.json')
        const node = yield* nodeMcp(canonical)
        const bun = yield* generateMcp(canonical)
        const paths = node.files.map((file) => file.path)
        expect(paths).toContain('src/server.ts')
        expect(paths).toContain('src/sdk/index.ts')
        expect(toEntries(node.files)).toEqual(toEntries(bun.files))
        expect(node.manifest).toEqual(bun.manifest)
      }).pipe(Effect.provide(NodeGeneratorPlatform)),
    180_000,
  )

  it.live(
    'generates the petstore v3 Scalar reference identically on Node and Bun services',
    () =>
      Effect.gen(function* () {
        const canonical = yield* loadCanonical('petstore-v3.json')
        const node = yield* nodeScalar(canonical)
        const bun = yield* generateScalarReference(canonical)
        const paths = node.files.map((file) => file.path)
        expect(paths).toContain('scalar.js')
        expect(paths).toContain('index.html')
        expect(toEntries(node.files)).toEqual(toEntries(bun.files))
        expect(node.archiveBase64).toBe(bun.archiveBase64)
      }).pipe(Effect.provide(NodeGeneratorPlatform)),
    180_000,
  )
})
