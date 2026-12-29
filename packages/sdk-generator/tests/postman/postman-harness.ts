/**
 * Harness of the Postman import specs. Each spec names a minimal collection
 * under `tests/postman/fixtures`. `importFixture` runs the import alone and
 * returns the inferred OpenAPI document with its diagnostics;
 * `canonicalizeFixture` runs the product's facade, which also indexes the
 * operations; `generateMcpFixture` goes on to generate the MCP project with a
 * verifier that accepts every file, so a spec can read the generated server
 * without starting the compiler. The helpers read fixtures synchronously, so
 * a missing file fails the test as a defect.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { makeGeneratorLive } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorRuntime'
import {
  McpAssetsService,
  McpGenerationService,
} from '@specemit/sdk-generator-mcp'
import { importPostmanDocument } from '@specemit/sdk-generator-postman/generator/artifact-workflows/postman-input'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import { record } from '../../src/generator/artifact-workflows/core'
import { canonicalizeSpecification } from '../../src/generator/artifact-workflows/specification'
import type {
  ArtifactDiagnostic,
  JsonObject,
} from '../../src/generator/artifact-workflows/types'

/**
 * Read one fixture collection.
 * @param name - File name under `tests/postman/fixtures`.
 * @returns The collection text.
 */
const fixtureText = (name: string): string =>
  readFileSync(
    fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)),
    'utf8',
  )

/**
 * Import one fixture collection as an OpenAPI document.
 * @param name - File name under `tests/postman/fixtures`.
 * @returns The inferred document, the import diagnostics and request origins.
 */
export const importFixture = (name: string) =>
  importPostmanDocument(record(JSON.parse(fixtureText(name))))

/**
 * Canonicalize one fixture collection through the product facade.
 * @param name - File name under `tests/postman/fixtures`.
 * @returns A lazy Effect yielding the canonical model; fails with the
 * workflow error when the collection is rejected.
 */
export const canonicalizeFixture = (name: string) =>
  Effect.suspend(() =>
    canonicalizeSpecification({ content: fixtureText(name), filename: name }),
  )

/** MCP generation whose verifier accepts every file. */
const unverifiedMcp = McpGenerationService.layer.pipe(
  Layer.provide(
    Layer.mergeAll(
      McpAssetsService.layer,
      Layer.succeed(VerificationService, { verify: () => Effect.void }),
      makeGeneratorLive(NodeGeneratorPlatform),
    ),
  ),
  // A broken generator configuration is a defect of the test setup.
  Layer.orDie,
)

/**
 * Generate the MCP project of one fixture collection.
 * @param name - File name under `tests/postman/fixtures`.
 * @returns A lazy Effect yielding the generated files; fails with the
 * workflow error of the import or the generator.
 */
export const generateMcpFixture = (name: string) =>
  Effect.gen(function* () {
    const canonical = yield* canonicalizeFixture(name)
    const mcp = yield* McpGenerationService
    return (yield* mcp.generate(canonical)).files
  }).pipe(Effect.provide(unverifiedMcp), Effect.provide(NodeGeneratorPlatform))

/**
 * Read a nested object of a document.
 * @param document - OpenAPI document, or an object inside it.
 * @param keys - Member names to follow from `document`.
 * @returns The object at that path, or an empty object when it is absent.
 */
export const at = (document: JsonObject, ...keys: string[]): JsonObject =>
  keys.reduce((node, key) => record(node[key]), document)

/**
 * Select the diagnostics that carry one code.
 * @param diagnostics - Findings of an import.
 * @param code - Stable diagnostic code to keep.
 * @returns The matching findings in their original order.
 */
export const withCode = (
  diagnostics: readonly ArtifactDiagnostic[],
  code: string,
): ArtifactDiagnostic[] =>
  diagnostics.filter((diagnostic) => diagnostic.code === code)
