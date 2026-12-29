/**
 * The `openapi` target behind `specemit convert`: serializes the canonical
 * OpenAPI 3.1 document with the Postman package's `serializeCanonicalOpenApi`
 * (stable key order, optional `x-specemit-provenance`) and plans
 * `openapi.json`, `openapi.yaml` or both under the `openapi/` folder. The YAML
 * is formatted by the shared `CodeFormatter`; the JSON is written byte for
 * byte, because its hash is the `canonicalSha256` the manifest records and
 * the preview finds the document by. It only plans files; `OutputWriter.commit` writes them. A serializer failure becomes
 * `TargetFailed` (exit 1). Other targets follow the same shape: a service with
 * one `plan(canonical, options)` operation returning a `TargetPlan`.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { serializeCanonicalOpenApiEffect } from '@specemit/sdk-generator-postman/generator/artifact-workflows/postman'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { TargetFailed } from '../errors'
import { toSpecDiagnostic } from '../services/spec-source.canonical'
import type {
  OpenApiTargetOptions,
  OpenApiTargetShape,
} from './openapi.target.types'
import { formatPlannedFiles } from './format-files'
import type { TargetFile, TargetPlan } from './target.types'
export type * from './openapi.target.types'

/** The normalized document as serialized; its bytes are what `canonicalSha256` identifies. */
const canonicalFiles: ReadonlySet<string> = new Set(['openapi.json'])

/**
 * Pick the serializations a format asks for.
 * @param format - `json`, `yaml` or `both`.
 * @param json - Serialized JSON.
 * @param yaml - Serialized YAML.
 * @returns The planned files, JSON first.
 */
const formatFiles = (
  format: OpenApiTargetOptions['format'],
  json: string,
  yaml: string,
): ReadonlyArray<TargetFile> => [
  ...(format === 'yaml' ? [] : [{ path: 'openapi.json', content: json }]),
  ...(format === 'json' ? [] : [{ path: 'openapi.yaml', content: yaml }]),
]

/**
 * Plan the normalized OpenAPI document.
 * @param canonical - Canonical specification shared by every target.
 * @param options - Format and provenance.
 * @returns The plan; `TargetFailed` when serialization fails.
 */
const plan = Effect.fn('OpenApiTarget.plan')(
  function* (canonical: CanonicalOpenApi, options: OpenApiTargetOptions) {
    const serialized = yield* serializeCanonicalOpenApiEffect(
      canonical,
      options.provenance,
    ).pipe(
      Effect.mapError(
        (error) =>
          new TargetFailed({
            target: 'openapi',
            phase: error.phase,
            detail: error.message,
            diagnostics: error.diagnostics.map(toSpecDiagnostic),
          }),
      ),
    )
    const { files, diagnostics } = yield* formatPlannedFiles(
      'openapi',
      formatFiles(options.format, serialized.json, serialized.yaml),
      canonicalFiles,
    )
    return {
      target: 'openapi',
      options: { format: options.format, provenance: options.provenance },
      files,
      summary: {
        format: options.format,
        files: files.map((file) => `openapi/${file.path}`),
        operations: canonical.operations.length,
      },
      ...(diagnostics.length > 0 ? { diagnostics } : {}),
    } satisfies TargetPlan
  },
  (effect) => observeOperation('OpenApiTarget.plan', effect, 'Debug'),
)

/** Plans the normalized OpenAPI document; see `OpenApiTargetShape`. */
export class OpenApiTarget extends Context.Service<
  OpenApiTarget,
  OpenApiTargetShape
>()('specemit/cli/targets/OpenApiTarget', { make: Effect.succeed({ plan }) }) {
  /** Live Layer; needs nothing. */
  static readonly layer = Layer.effect(this, this.make)
}
