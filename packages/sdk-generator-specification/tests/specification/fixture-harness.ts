/**
 * Shared helpers for the canonicalization specs. Each spec names a minimal
 * contract under `tests/fixtures`, runs it through the live
 * `canonicalizeSpecification` operation and inspects the canonical document
 * and its diagnostics. The helpers read the fixture synchronously, so a
 * missing file fails the test as a defect rather than a typed failure.
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as Effect from 'effect/Effect'
import { record } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type {
  ArtifactDiagnostic,
  JsonObject,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { canonicalizeSpecification } from '../../src/index'

/**
 * Canonicalize one fixture contract.
 * @param name - File name under `tests/fixtures`, including its extension.
 * @returns A lazy Effect yielding the canonical model, or failing with the
 * workflow error the fixture is expected to raise.
 */
export const canonicalizeFixture = (name: string) =>
  Effect.suspend(() =>
    canonicalizeSpecification({
      content: readFileSync(
        fileURLToPath(new URL(`../fixtures/${name}`, import.meta.url)),
        'utf8',
      ),
      filename: name,
    }),
  )

/**
 * Select the diagnostics that carry one code.
 * @param diagnostics - Findings of a canonicalization run.
 * @param code - Stable diagnostic code to keep.
 * @returns The matching findings in their original order.
 */
export const withCode = (
  diagnostics: readonly ArtifactDiagnostic[],
  code: string,
): ArtifactDiagnostic[] =>
  diagnostics.filter((diagnostic) => diagnostic.code === code)

/**
 * Read a nested object of a canonical document.
 * @param document - Canonical document, or an object inside it.
 * @param keys - Member names to follow from `document`.
 * @returns The object at that path, or an empty object when it is absent.
 */
export const at = (document: JsonObject, ...keys: string[]): JsonObject =>
  keys.reduce((node, key) => record(node[key]), document)
