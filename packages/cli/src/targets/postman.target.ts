/**
 * The `postman` target behind `specemit postman` and `postman sync`. `plan`
 * converts the canonical specification with `exportPostman` and plans the one
 * collection file; `sync` runs `syncPostmanCollection` on an existing
 * collection and summarizes `collectionChangeReport` as added, changed and
 * removed requests. This file maps the CLI's option names
 * (`postman.schemas.ts`) to the generator's. The collection JSON goes through
 * the shared `CodeFormatter`. Both operations are deterministic: identical
 * input and options give identical bytes. Failures
 * become `TargetFailed` (exit 1).
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import {
  exportPostman,
  syncPostmanCollection,
  type PostmanOptions,
} from '@specemit/sdk-generator-postman/generator/artifact-workflows/postman'
import { formatDiagnostics } from '@specemit/sdk-generator-shared/formatting/code-formatter.report'
import { CodeFormatter } from '@specemit/sdk-generator-shared/formatting/code-formatter.service'
import { stableJson } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import type {
  PostmanChange,
  PostmanSyncOptions,
  PostmanTargetOptions,
  PostmanTargetShape,
} from './postman.target.types'
import { formatPlannedFiles } from './format-files'
import { workflowFailed } from './target.failure'
import type { TargetPlan } from './target.types'
export type * from './postman.target.types'

/**
 * Map CLI option names to the generator's.
 * @param options - Effective conversion options.
 * @returns The generator's conversion options.
 */
const toGeneratorOptions = (options: PostmanTargetOptions): PostmanOptions => ({
  folderStrategy: options.folders === 'paths' ? 'Paths' : 'Tags',
  requestNameSource: options.requestNames === 'url' ? 'URL' : 'Fallback',
  requestParametersResolution:
    options.examples === 'schema' ? 'Schema' : 'Example',
  exampleParametersResolution:
    options.examples === 'schema' ? 'Schema' : 'Example',
  includeAuthInfoInExample: options.includeAuth,
})

/**
 * The options as written to the manifest.
 * @param options - Effective conversion options.
 * @returns The same values as plain JSON.
 */
const recorded = (options: PostmanTargetOptions) => ({
  folders: options.folders,
  requestNames: options.requestNames,
  examples: options.examples,
  includeAuth: options.includeAuth,
})

/**
 * Plan the collection file.
 * @param canonical - Canonical specification shared by every target.
 * @param options - Effective conversion options.
 * @returns The plan with one `*.postman_collection.json`; `TargetFailed` when conversion fails.
 */
const plan = Effect.fn('PostmanTarget.plan')(
  function* (canonical: CanonicalOpenApi, options: PostmanTargetOptions) {
    const result = yield* exportPostman(
      canonical,
      toGeneratorOptions(options),
    ).pipe(Effect.mapError(workflowFailed('postman')))
    const { files, diagnostics } = yield* formatPlannedFiles('postman', [
      { path: result.filename, content: stableJson(result.collection) },
    ])
    return {
      target: 'postman',
      options: recorded(options),
      files,
      summary: { file: `postman/${result.filename}` },
      ...(diagnostics.length > 0 ? { diagnostics } : {}),
    } satisfies TargetPlan
  },
  (effect) => observeOperation('PostmanTarget.plan', effect, 'Debug'),
)

/**
 * Update an existing collection.
 * @param canonical - Canonical specification.
 * @param collection - Contents of the existing collection.
 * @param options - Effective sync options.
 * @returns The updated collection and its changes; `TargetFailed` when the collection is invalid or conversion fails.
 */
const sync = Effect.fn('PostmanTarget.sync')(
  function* (
    canonical: CanonicalOpenApi,
    collection: string,
    options: PostmanSyncOptions,
  ) {
    const result = yield* syncPostmanCollection(
      canonical,
      { content: collection, filename: 'collection.json' },
      {
        syncExamples: options.syncExamples,
        deleteOrphanedRequests: options.deleteOrphans,
        conversion: toGeneratorOptions(options),
      },
    ).pipe(Effect.mapError(workflowFailed('postman')))
    const changes: ReadonlyArray<PostmanChange> = result.changes.flatMap(
      ({ kind, identity, name, pointer }) =>
        kind === 'retained' ? [] : [{ kind, identity, name, pointer }],
    )
    const formatter = yield* CodeFormatter
    const formatted = yield* formatter.formatFiles([
      { path: 'collection.json', content: stableJson(result.collection) },
    ])
    return {
      // One file in, one file out; a collection too large to format keeps `stableJson`'s layout.
      collection: formatted.files.map((file) => file.content).join(''),
      changes,
      retained: result.changes.length - changes.length,
      diagnostics: formatDiagnostics(formatted.report),
    }
  },
  (effect) => observeOperation('PostmanTarget.sync', effect, 'Debug'),
)

/** Plans the Postman collection and syncs existing ones; see `PostmanTargetShape`. */
export class PostmanTarget extends Context.Service<
  PostmanTarget,
  PostmanTargetShape
>()('specemit/cli/targets/PostmanTarget', {
  make: Effect.succeed({ plan, sync } satisfies PostmanTargetShape),
}) {
  /** Live Layer; needs nothing. */
  static readonly layer = Layer.effect(this, this.make)
}
