/**
 * Runs each non-SDK target (docs, Postman, Scalar, MCP) for one canonical
 * contract under a selected platform and returns its files, so the platform
 * specs can compare Node and Bun runs. The Bun side uses the existing default
 * entry points (`generateMcp`, `generateScalarReference`); the Node side uses
 * `makeMcpLive` / `makeScalarLive` over `NodeGeneratorPlatform`. Documentation
 * and Postman use no platform service, so both sides run the same function.
 */
import * as Effect from 'effect/Effect'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import {
  generateMcp,
  makeMcpLive,
  McpGenerationService,
} from '@specemit/sdk-generator-mcp'
import { ScalarGenerationService } from '@specemit/sdk-generator-scalar'
import { createCanonicalDocumentation } from '../../src/generator/artifact-workflows/documentation'
import { stableJson } from '../../src/generator/artifact-workflows/core'
import { exportPostman } from '../../src/generator/artifact-workflows/postman'
import {
  generateScalarReference,
  makeScalarLive,
} from '../../src/generator/artifact-workflows/scalar'
import type { CanonicalOpenApi } from '../../src/generator/artifact-workflows/types'

/** Platform side of a comparison. */
export type PlatformSide = 'node' | 'bun'

/**
 * Generate the MCP project on one side.
 * @param canonical - Accepted canonical contract.
 * @param side - `node` for `makeMcpLive(NodeGeneratorPlatform)`, `bun` for the `generateMcp` default.
 * @returns A lazy list of the project's files.
 */
export const mcpFiles = (canonical: CanonicalOpenApi, side: PlatformSide) => {
  if (side === 'bun')
    return generateMcp(canonical).pipe(Effect.map((result) => result.files))
  return Effect.gen(function* () {
    const mcp = yield* McpGenerationService
    return (yield* mcp.generate(canonical)).files
  }).pipe(Effect.provide(makeMcpLive(NodeGeneratorPlatform)))
}

/**
 * Generate the Scalar reference on one side.
 * @param canonical - Accepted canonical contract.
 * @param side - `node` for `makeScalarLive(NodeGeneratorPlatform)`, `bun` for the `generateScalarReference` default.
 * @returns A lazy list of the reference's files, including `manifest.json`.
 */
export const scalarFiles = (
  canonical: CanonicalOpenApi,
  side: PlatformSide,
) => {
  if (side === 'bun')
    return generateScalarReference(canonical).pipe(
      Effect.map((result) => result.files),
    )
  return Effect.gen(function* () {
    const scalar = yield* ScalarGenerationService
    return (yield* scalar.generate(canonical)).files
  }).pipe(Effect.provide(makeScalarLive(NodeGeneratorPlatform)))
}

/**
 * Generate the documentation artifacts and rendered preview.
 * @param canonical - Accepted canonical contract.
 * @param fixture - Source file name, which selects the source format shown in the docs.
 * @returns A lazy list of documentation artifacts plus the preview as `docs-preview.json`.
 */
export const docsFiles = (canonical: CanonicalOpenApi, fixture: string) =>
  Effect.sync(() => {
    const docs = createCanonicalDocumentation(canonical, fixture)
    return [
      ...docs.artifacts.map((artifact) => ({
        path: artifact.path,
        content: artifact.content,
      })),
      { path: 'docs-preview.json', content: stableJson(docs.docsPreview) },
    ]
  })

/**
 * Export the Postman collection with default options.
 * @param canonical - Accepted canonical contract.
 * @returns A lazy single-file list holding the stable collection JSON.
 */
export const postmanFiles = (canonical: CanonicalOpenApi) =>
  exportPostman(canonical).pipe(
    Effect.map((result) => [
      { path: result.filename, content: stableJson(result.collection) },
    ]),
  )
