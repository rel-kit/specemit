import type {
  Dictionary,
  DocsExampleSource,
  DocsExample,
  DocsMediaExample,
  RawExampleSource,
  DocsExampleMode,
} from './examples.types'
export type {
  DocsExampleSource,
  DocsExample,
  DocsMediaExample,
  RawExampleSource,
  DocsExampleMode,
} from './examples.types'
import { sample as sampleOpenApiSchema } from 'openapi-sampler'

import type { OpenApi } from '../../../openapi/common/interfaces/OpenApi'

/**
 * Test object under the sdk documentation contract.
 * @param value - Value examined or transformed by the declared operation.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Display example value for sdk documentation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `unknown` result.
 */
const displayExampleValue = (value: unknown): unknown => {
  if (
    typeof value === 'string' &&
    value.length >= 512 &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(value)
  ) {
    return '<base64 data omitted>'
  }
  if (Array.isArray(value)) {
    return value.map(displayExampleValue)
  }
  if (isObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        displayExampleValue(child),
      ]),
    )
  }
  return value
}

/**
 * Explicit examples for sdk documentation.
 * @param source - Source data or source identity consumed by this operation.
 * @returns The `DocsExample[]` result.
 */
const explicitExamples = (source: RawExampleSource): DocsExample[] => {
  if (source.example !== undefined) {
    return [{ source: 'explicit', value: displayExampleValue(source.example) }]
  }

  return Object.entries(source.examples ?? {})
    .map(([name, example]) => ({
      name,
      source: 'explicit' as const,
      summary: example.summary,
      value: displayExampleValue(example.value),
    }))
    .filter((example) => example.value !== undefined)
}

/**
 * Schema example for sdk documentation.
 * @param source - Source data or source identity consumed by this operation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param mode - Operation mode selecting the applicable behavior branch.
 * @returns The `DocsExample[]` result.
 */
const schemaExample = (
  source: RawExampleSource,
  openApi: OpenApi | Record<string, unknown> | undefined,
  mode: DocsExampleMode,
): DocsExample[] => {
  if (!source.schema || !isObject(source.schema)) {
    return []
  }

  const value = sampleOpenApiSchema(
    source.schema as never,
    {
      maxSampleDepth: 4,
      quiet: true,
      skipReadOnly: mode === 'request',
      skipWriteOnly: mode === 'response',
    } as never,
    openApi,
  )

  return value === undefined ? [] : [{ source: 'schema', value }]
}

/**
 * Collect docs examples for sdk documentation.
 * @param source - Source data or source identity consumed by this operation.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param mode - Operation mode selecting the applicable behavior branch.
 * @returns The `DocsExample[]` result.
 */
export const collectDocsExamples = (
  source: RawExampleSource | undefined,
  openApi: OpenApi | Record<string, unknown> | undefined,
  mode: DocsExampleMode,
): DocsExample[] => {
  if (!source) {
    return []
  }

  const examples = explicitExamples(source)
  return examples.length ? examples : schemaExample(source, openApi, mode)
}

/**
 * Collect docs media examples for sdk documentation.
 * @param content - Exact text or bytes consumed by this boundary.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param mode - Operation mode selecting the applicable behavior branch.
 * @returns The `DocsMediaExample[]` result.
 */
export const collectDocsMediaExamples = (
  content: Dictionary<RawExampleSource> | undefined,
  openApi: OpenApi | Record<string, unknown> | undefined,
  mode: DocsExampleMode,
): DocsMediaExample[] =>
  Object.entries(content ?? {}).flatMap(([mediaType, media]) =>
    collectDocsExamples(media, openApi, mode).map((example) => ({
      ...example,
      mediaType,
    })),
  )
