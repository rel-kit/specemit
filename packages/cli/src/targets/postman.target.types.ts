/**
 * Contracts for the `postman` target and the collection sync: effective
 * options in the CLI's vocabulary and the service shapes `specemit postman`,
 * `specemit postman sync` and `generate` call.
 */
import type * as Effect from 'effect/Effect'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { TargetFailed } from '../errors'
import type { SpecDiagnostic } from '../errors.types'
import type {
  PostmanExamples,
  PostmanFolders,
  PostmanRequestNames,
} from './postman.schemas'
import type { TargetPlan } from './target.types'

/** Effective conversion options recorded in the manifest. */
export type PostmanTargetOptions = {
  /** Folder grouping. */
  readonly folders: typeof PostmanFolders.Type
  /** Request naming. */
  readonly requestNames: typeof PostmanRequestNames.Type
  /** Example source. */
  readonly examples: typeof PostmanExamples.Type
  /** Whether examples carry authentication info. */
  readonly includeAuth: boolean
}

/** Effective sync options: the conversion options plus the sync switches. */
export type PostmanSyncOptions = PostmanTargetOptions & {
  /** Refresh example responses. */
  readonly syncExamples: boolean
  /** Delete requests the specification no longer has. */
  readonly deleteOrphans: boolean
}

/** One difference between the old and the synced collection. */
export type PostmanChange = {
  /** `added`, `changed` or `removed`. */
  readonly kind: 'added' | 'changed' | 'removed'
  /** Request identity, `METHOD /path#n`. */
  readonly identity: string
  /** Request name. */
  readonly name: string
  /** JSON pointer of the request in the collection. */
  readonly pointer: string
}

/** The updated collection and what changed in it. */
export type PostmanSyncResult = {
  /** Updated collection, serialized with stable key order. */
  readonly collection: string
  /** Added, changed and removed requests, sorted by identity. */
  readonly changes: ReadonlyArray<PostmanChange>
  /** Number of requests left as they were. */
  readonly retained: number
  /** `FORMAT_SKIPPED_LARGE` or `FORMAT_FAILED` when the collection was written with its serialized layout; it is named `collection.json` there. Empty otherwise. */
  readonly diagnostics: ReadonlyArray<SpecDiagnostic>
}

/** Plans the `postman/` folder and syncs an existing collection. */
export type PostmanTargetShape = {
  /**
   * Convert the specification to a collection and plan its file.
   * @param canonical - Canonical specification.
   * @param options - Effective options.
   */
  readonly plan: (
    canonical: CanonicalOpenApi,
    options: PostmanTargetOptions,
  ) => Effect.Effect<TargetPlan, TargetFailed>
  /**
   * Update an existing collection from the specification.
   * @param canonical - Canonical specification.
   * @param collection - Contents of the existing collection file.
   * @param options - Effective sync options.
   */
  readonly sync: (
    canonical: CanonicalOpenApi,
    collection: string,
    options: PostmanSyncOptions,
  ) => Effect.Effect<PostmanSyncResult, TargetFailed>
}
